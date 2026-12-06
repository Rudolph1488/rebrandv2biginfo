import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { logEvent } from '@/lib/logger';
import { fetchAllOrgProducts } from '@/lib/fetchAllOrgProducts';
import { invalidateProductsCache } from '@/lib/productsCache';
import { z } from 'zod';
import { parseJsonBody } from '@/lib/validation/apiSchemas';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const syncB2BProductsSchema = z.object({
  orgId: z.string().uuid('Некоректний orgId'),
  channelId: z.string().uuid().optional(),
  b2bUrl: z.string().trim().max(500).optional(),
  apiKey: z.string().trim().max(500).optional(),
  page: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(10).max(200).default(25),
});

interface RemoteB2BProduct {
  title?: string;
  sku?: string | null;
  price?: number;
  costPrice?: number;
  category?: string | null;
  brand?: string | null;
}

const INSERT_CHUNK_SIZE = 500;
const UPDATE_CONCURRENCY = 20;

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsed = await parseJsonBody(request, syncB2BProductsSchema);
    if (!parsed.ok) return parsed.response;

    const { orgId, channelId, b2bUrl: bodyUrl, apiKey: bodyKey, page, limit } =
      parsed.data;
    const membership = ctx.memberships.find((m) => m.org_id === orgId);
    const isAdmin =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin';

    if (
      !isAdmin &&
      !membership?.permissions?.products &&
      !membership?.permissions?.settings
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();

    let channelQuery = admin
      .from('integration_channels')
      .select('id, name, config, webhook_secret')
      .eq('org_id', orgId)
      .eq('type', 'b2b')
      .eq('is_active', true);

    if (channelId) {
      channelQuery = channelQuery.eq('id', channelId);
    }

    const { data: channels } = await channelQuery.limit(1);
    const channel = channels?.[0];
    const cfg = (channel?.config || {}) as Record<string, unknown>;

    const rawUrl =
      bodyUrl?.trim() ||
      (typeof cfg.b2b_url === 'string' && cfg.b2b_url.trim()) ||
      process.env.B2B_PORTAL_URL ||
      '';

    if (!rawUrl) {
      return NextResponse.json(
        {
          error:
            'Не вказано URL B2B сайту. Додайте канал «B2B Портал» у Налаштуваннях → Інтеграції або задайте B2B_PORTAL_URL.',
        },
        { status: 400 }
      );
    }

    const baseUrl = rawUrl.replace(/\/+$/, '');
    const productsBase = baseUrl.endsWith('/api/crm/products')
      ? baseUrl
      : `${baseUrl}/api/crm/products`;
    const productsEndpoint = `${productsBase}?page=${page}&limit=${limit}`;

    const apiKey =
      bodyKey?.trim() ||
      (typeof cfg.b2b_api_key === 'string' && cfg.b2b_api_key.trim()) ||
      channel?.webhook_secret ||
      process.env.B2B_API_KEY ||
      '';

    const res = await fetch(productsEndpoint, {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
      },
      signal: AbortSignal.timeout(25000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return NextResponse.json(
        {
          error: `B2B сайт відповів помилкою (${res.status}): ${errText.slice(0, 200)}`,
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      success?: boolean;
      hasMore?: boolean;
      products?: RemoteB2BProduct[];
    };

    const remoteProducts = Array.isArray(data.products) ? data.products : [];
    const hasMore = Boolean(data.hasMore);

    if (remoteProducts.length === 0) {
      return NextResponse.json({
        ok: true,
        page,
        hasMore: false,
        nextPage: null,
        imported: 0,
        updated: 0,
        skipped: 0,
        total: 0,
      });
    }

    // Load existing categories (optional if 0012 migration is missing)
    const { data: existingCats, error: catsErr } = await admin
      .from('product_categories')
      .select('id, name')
      .eq('org_id', orgId);

    const hasCategoriesTable = !catsErr;
    const categoryIdByName = new Map<string, string>();
    if (hasCategoriesTable && existingCats) {
      for (const c of existingCats) {
        categoryIdByName.set(c.name.trim().toLowerCase(), c.id);
      }
    }

    if (hasCategoriesTable) {
      const missingCategoryNames = Array.from(
        new Set(
          remoteProducts
            .map((p) => (p.category || 'B2B Каталог').trim())
            .filter((name) => name && !categoryIdByName.has(name.toLowerCase()))
        )
      );

      if (missingCategoryNames.length > 0) {
        const { data: insertedCats } = await admin
          .from('product_categories')
          .insert(
            missingCategoryNames.map((name, idx) => ({
              org_id: orgId,
              name,
              branding_mode: 'none',
              position: (existingCats?.length || 0) + idx,
            }))
          )
          .select('id, name');

        for (const c of insertedCats || []) {
          categoryIdByName.set(c.name.trim().toLowerCase(), c.id);
        }
      }
    }

    // Load all existing products in this org (paginated) for fast in-memory diffing
    type ExistingRow = {
      id: string;
      name: string;
      sku: string | null;
      sale_price: number;
      cost_price: number;
      category: string | null;
      category_id?: string | null;
      brand?: string | null;
      is_active: boolean;
    };

    const { error: brandColErr } = await admin
      .from('products')
      .select('brand')
      .limit(1);
    const hasBrandCol = !brandColErr;

    const existingProducts = await fetchAllOrgProducts<ExistingRow>(admin, {
      orgId,
      columns: hasBrandCol
        ? 'id, name, sku, sale_price, cost_price, category, category_id, brand, is_active'
        : 'id, name, sku, sale_price, cost_price, category, category_id, is_active',
    });

    const bySku = new Map<string, ExistingRow>();
    const byName = new Map<string, ExistingRow>();
    for (const ep of (existingProducts || []) as ExistingRow[]) {
      if (ep.sku) bySku.set(ep.sku.trim().toLowerCase(), ep);
      if (ep.name) byName.set(ep.name.trim().toLowerCase(), ep);
    }

    const toInsert: Array<Record<string, unknown>> = [];
    const toUpdate: Array<{ id: string; payload: Record<string, unknown> }> = [];
    const coverIdsToDeactivate = new Set<string>();
    let skipped = 0;
    const now = new Date().toISOString();

    for (const rp of remoteProducts) {
      const cleanName = String(rp.title || '').trim();
      if (!cleanName) continue;

      // If this is a variant like "Base Name (Color, Size)", deactivate any old cover product "Base Name"
      const variantMatch = cleanName.match(/^(.+?)\s+\([^()]+\)$/);
      if (variantMatch) {
        const baseTitleLower = variantMatch[1].trim().toLowerCase();
        const coverRow = byName.get(baseTitleLower);
        if (coverRow && coverRow.id !== 'pending' && coverRow.is_active) {
          coverIdsToDeactivate.add(coverRow.id);
          coverRow.is_active = false;
        }
      }

      const cleanSku = rp.sku ? String(rp.sku).trim() : null;
      const cleanCategory = (rp.category || 'B2B Каталог').trim();
      const cleanBrand = rp.brand ? String(rp.brand).trim() || null : null;
      const catId = hasCategoriesTable
        ? categoryIdByName.get(cleanCategory.toLowerCase()) || null
        : undefined;
      const salePrice = Number(rp.price) || 0;
      const costPrice = Number(rp.costPrice) || 0;

      const existing =
        (cleanSku && bySku.get(cleanSku.toLowerCase())) ||
        byName.get(cleanName.toLowerCase()) ||
        null;

      if (existing) {
        const unchanged =
          existing.name === cleanName &&
          Number(existing.sale_price) === salePrice &&
          Number(existing.cost_price) === costPrice &&
          (existing.category || '') === cleanCategory &&
          (catId === undefined || (existing.category_id || null) === catId) &&
          (!hasBrandCol || (existing.brand || null) === cleanBrand) &&
          existing.is_active === true;

        if (unchanged) {
          skipped++;
          continue;
        }

        const updatePayload: Record<string, unknown> = {
          name: cleanName,
          sku: cleanSku,
          category: cleanCategory,
          sale_price: salePrice,
          cost_price: costPrice,
          is_active: true,
          updated_at: now,
        };
        if (catId !== undefined) {
          updatePayload.category_id = catId;
        }
        if (hasBrandCol) {
          updatePayload.brand = cleanBrand;
        }
        toUpdate.push({ id: existing.id, payload: updatePayload });
      } else {
        const insertPayload: Record<string, unknown> = {
          org_id: orgId,
          name: cleanName,
          sku: cleanSku,
          category: cleanCategory,
          sale_price: salePrice,
          cost_price: costPrice,
          unit: 'шт',
          is_active: true,
          updated_at: now,
        };
        if (catId !== undefined) {
          insertPayload.category_id = catId;
        }
        if (hasBrandCol) {
          insertPayload.brand = cleanBrand;
        }
        toInsert.push(insertPayload);

        // Prevent duplicate inserts within the same batch
        const stub: ExistingRow = {
          id: 'pending',
          name: cleanName,
          sku: cleanSku,
          sale_price: salePrice,
          cost_price: costPrice,
          category: cleanCategory,
          category_id: catId ?? null,
          is_active: true,
        };
        if (cleanSku) bySku.set(cleanSku.toLowerCase(), stub);
        byName.set(cleanName.toLowerCase(), stub);
      }
    }

    let imported = 0;
    for (let i = 0; i < toInsert.length; i += INSERT_CHUNK_SIZE) {
      const chunk = toInsert.slice(i, i + INSERT_CHUNK_SIZE);
      const { error } = await admin.from('products').insert(chunk);
      if (!error) {
        imported += chunk.length;
      }
    }

    let updated = 0;
    for (let i = 0; i < toUpdate.length; i += UPDATE_CONCURRENCY) {
      const chunk = toUpdate.slice(i, i + UPDATE_CONCURRENCY);
      const results = await Promise.all(
        chunk.map((item) =>
          admin
            .from('products')
            .update(item.payload)
            .eq('id', item.id)
            .eq('org_id', orgId)
        )
      );
      updated += results.filter((r) => !r.error).length;
    }

    if (coverIdsToDeactivate.size > 0) {
      const ids = Array.from(coverIdsToDeactivate);
      for (let i = 0; i < ids.length; i += 200) {
        const chunk = ids.slice(i, i + 200);
        await admin
          .from('products')
          .update({ is_active: false, updated_at: now })
          .eq('org_id', orgId)
          .in('id', chunk);
      }
    }

    if (imported > 0 || updated > 0 || coverIdsToDeactivate.size > 0) {
      invalidateProductsCache(orgId);
    }

    if (imported > 0 || updated > 0 || page === 0) {
      await recordAuditLog({
        orgId,
        userId: ctx.user.id,
        userEmail: ctx.user.email,
        action: 'b2b.products_synced',
        entityType: 'product',
        metadata: {
          page,
          imported,
          updated,
          skipped,
          total: remoteProducts.length,
          source: baseUrl,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      page,
      hasMore,
      nextPage: hasMore ? page + 1 : null,
      imported,
      updated,
      skipped,
      total: remoteProducts.length,
    });
  } catch (err) {
    logEvent('error', 'B2B products sync failed', {
      route: '/api/integrations/b2b/sync-products',
      userId: ctx.user.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: 'Не вдалося синхронізувати товари з B2B сайту' },
      { status: 500 }
    );
  }
}
