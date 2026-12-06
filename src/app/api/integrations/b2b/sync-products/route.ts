import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { logEvent } from '@/lib/logger';
import { z } from 'zod';
import { parseJsonBody } from '@/lib/validation/apiSchemas';

const syncB2BProductsSchema = z.object({
  orgId: z.string().uuid('Некоректний orgId'),
  channelId: z.string().uuid().optional(),
  b2bUrl: z.string().trim().max(500).optional(),
  apiKey: z.string().trim().max(500).optional(),
});

interface RemoteB2BProduct {
  id?: string | number;
  title?: string;
  sku?: string | null;
  price?: number;
  category?: string | null;
}

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsed = await parseJsonBody(request, syncB2BProductsSchema);
    if (!parsed.ok) return parsed.response;

    const { orgId, channelId, b2bUrl: bodyUrl, apiKey: bodyKey } = parsed.data;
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
    const cfg = ((channel?.config || {}) as Record<string, unknown>);

    const rawUrl =
      bodyUrl?.trim() ||
      (typeof cfg.b2b_url === 'string' && cfg.b2b_url.trim()) ||
      process.env.B2B_PORTAL_URL ||
      '';

    if (!rawUrl) {
      return NextResponse.json(
        {
          error:
            'Не вказано URL B2B сайту. Додайте канал «B2B Портал» у Налаштуваннях → Інтеграції та вкажіть URL сайту.',
        },
        { status: 400 }
      );
    }

    const baseUrl = rawUrl.replace(/\/+$/, '');
    const productsEndpoint = baseUrl.endsWith('/api/crm/products')
      ? baseUrl
      : `${baseUrl}/api/crm/products`;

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
      products?: RemoteB2BProduct[];
      error?: string;
    };

    const remoteProducts = Array.isArray(data.products) ? data.products : [];
    if (remoteProducts.length === 0) {
      return NextResponse.json({
        ok: true,
        imported: 0,
        updated: 0,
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

    // Ensure all needed categories exist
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

    // Load existing products in this org to deduplicate by SKU or name
    const { data: existingProducts } = await admin
      .from('products')
      .select('id, name, sku')
      .eq('org_id', orgId);

    const bySku = new Map<string, string>();
    const byName = new Map<string, string>();
    for (const ep of existingProducts || []) {
      if (ep.sku) bySku.set(ep.sku.trim().toLowerCase(), ep.id);
      if (ep.name) byName.set(ep.name.trim().toLowerCase(), ep.id);
    }

    let imported = 0;
    let updated = 0;
    const now = new Date().toISOString();

    for (const rp of remoteProducts) {
      const cleanName = String(rp.title || '').trim();
      if (!cleanName) continue;

      const cleanSku = rp.sku ? String(rp.sku).trim() : null;
      const cleanCategory = (rp.category || 'B2B Каталог').trim();
      const catId = hasCategoriesTable
        ? categoryIdByName.get(cleanCategory.toLowerCase()) || null
        : undefined;
      const salePrice = Number(rp.price) || 0;

      const existingId =
        (cleanSku && bySku.get(cleanSku.toLowerCase())) ||
        byName.get(cleanName.toLowerCase()) ||
        null;

      const payload: Record<string, unknown> = {
        org_id: orgId,
        name: cleanName,
        sku: cleanSku,
        category: cleanCategory,
        sale_price: salePrice,
        unit: 'шт',
        is_active: true,
        updated_at: now,
      };
      if (catId !== undefined) {
        payload.category_id = catId;
      }

      if (existingId) {
        const { error } = await admin
          .from('products')
          .update(payload)
          .eq('id', existingId)
          .eq('org_id', orgId);
        if (!error) updated++;
      } else {
        const { data: created, error } = await admin
          .from('products')
          .insert({ ...payload, cost_price: 0 })
          .select('id')
          .single();
        if (!error && created) {
          imported++;
          if (cleanSku) bySku.set(cleanSku.toLowerCase(), created.id);
          byName.set(cleanName.toLowerCase(), created.id);
        }
      }
    }

    await recordAuditLog({
      orgId,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      action: 'b2b.products_synced',
      entityType: 'product',
      metadata: {
        imported,
        updated,
        total: remoteProducts.length,
        source: baseUrl,
      },
    });

    return NextResponse.json({
      ok: true,
      imported,
      updated,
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
