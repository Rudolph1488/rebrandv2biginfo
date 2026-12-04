import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { logEvent } from '@/lib/logger';
import {
  parseJsonBody,
  productsMutationSchema,
} from '@/lib/validation/apiSchemas';

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsed = await parseJsonBody(request, productsMutationSchema);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const membership = ctx.memberships.find((m) => m.org_id === body.orgId);
    const isAdmin =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin';

    if (!isAdmin && !membership?.permissions?.products) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const canViewCost = isAdmin || Boolean(membership?.permissions?.view_cost_price);
    const admin = createAdminClient();

    if (body.action === 'save_product') {
      const payload: Record<string, unknown> = {
        org_id: body.orgId,
        name: body.name,
        sku: body.sku || null,
        category: body.category || null,
        sale_price: body.salePrice,
        unit: body.unit,
        updated_at: new Date().toISOString(),
      };
      if (!body.categoriesMigrationMissing) {
        payload.category_id = body.categoryId || null;
      }
      if (canViewCost && body.costPrice !== undefined) {
        payload.cost_price = body.costPrice;
      }

      if (body.id) {
        const { data, error } = await admin
          .from('products')
          .update(payload)
          .eq('id', body.id)
          .eq('org_id', body.orgId)
          .select()
          .single();

        if (error || !data) {
          return NextResponse.json(
            { error: error?.message || 'Не вдалося оновити товар' },
            { status: 400 }
          );
        }

        await recordAuditLog({
          orgId: body.orgId,
          userId: ctx.user.id,
          userEmail: ctx.user.email,
          action: 'product.updated',
          entityType: 'product',
          entityId: body.id,
          metadata: { name: body.name, sale_price: body.salePrice },
        });
        return NextResponse.json({ data });
      }

      const { data, error } = await admin
        .from('products')
        .insert(payload)
        .select()
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Не вдалося створити товар' },
          { status: 400 }
        );
      }

      await recordAuditLog({
        orgId: body.orgId,
        userId: ctx.user.id,
        userEmail: ctx.user.email,
        action: 'product.created',
        entityType: 'product',
        entityId: data.id,
        metadata: { name: body.name, sale_price: body.salePrice },
      });
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.action === 'delete_product') {
      const { error } = await admin
        .from('products')
        .delete()
        .eq('id', body.id)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await recordAuditLog({
        orgId: body.orgId,
        userId: ctx.user.id,
        userEmail: ctx.user.email,
        action: 'product.deleted',
        entityType: 'product',
        entityId: body.id,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'save_category') {
      if (body.id) {
        const { data, error } = await admin
          .from('product_categories')
          .update({ name: body.name, branding_mode: body.brandingMode })
          .eq('id', body.id)
          .eq('org_id', body.orgId)
          .select()
          .single();

        if (error || !data) {
          return NextResponse.json(
            { error: error?.message || 'Не вдалося оновити категорію' },
            { status: 400 }
          );
        }
        return NextResponse.json({ data });
      }

      const { data, error } = await admin
        .from('product_categories')
        .insert({
          org_id: body.orgId,
          name: body.name,
          branding_mode: body.brandingMode,
          position: body.position ?? 0,
        })
        .select()
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Не вдалося створити категорію' },
          { status: 400 }
        );
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.action === 'seed_categories') {
      const { data, error } = await admin
        .from('product_categories')
        .insert(
          body.categories.map((c) => ({
            org_id: body.orgId,
            name: c.name,
            branding_mode: c.branding_mode,
            position: c.position,
          }))
        )
        .select();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Не вдалося додати категорії' },
          { status: 400 }
        );
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.action === 'delete_category') {
      const { error } = await admin
        .from('product_categories')
        .delete()
        .eq('id', body.id)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'create_print_zone') {
      const { data, error } = await admin
        .from('print_zones')
        .insert({
          org_id: body.orgId,
          name: body.name,
          default_width_cm: body.defaultWidthCm,
          default_height_cm: body.defaultHeightCm,
          position: body.position,
        })
        .select()
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Не вдалося створити зону друку' },
          { status: 400 }
        );
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.action === 'seed_print_zones') {
      const { data, error } = await admin
        .from('print_zones')
        .insert(
          body.zones.map((z) => ({
            org_id: body.orgId,
            name: z.name,
            default_width_cm: z.default_width_cm,
            default_height_cm: z.default_height_cm,
            position: z.position,
          }))
        )
        .select();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Не вдалося додати зони друку' },
          { status: 400 }
        );
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.action === 'delete_print_zone') {
      const { error } = await admin
        .from('print_zones')
        .delete()
        .eq('id', body.id)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'create_print_option') {
      const { data, error } = await admin
        .from('print_options')
        .insert({
          org_id: body.orgId,
          name: body.name,
          price: body.price,
          cost_price: canViewCost ? body.costPrice ?? 0 : 0,
          position: body.position,
        })
        .select()
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Не вдалося створити опцію друку' },
          { status: 400 }
        );
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.action === 'seed_print_options') {
      const { data, error } = await admin
        .from('print_options')
        .insert(
          body.options.map((o) => ({
            org_id: body.orgId,
            name: o.name,
            price: o.price,
            cost_price: canViewCost ? o.cost_price : 0,
            position: o.position,
          }))
        )
        .select();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || 'Не вдалося додати опції друку' },
          { status: 400 }
        );
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.action === 'delete_print_option') {
      const { error } = await admin
        .from('print_options')
        .delete()
        .eq('id', body.id)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'save_dtf_settings') {
      const { error } = await admin
        .from('organizations')
        .update({ dtf_settings: body.dtfSettings })
        .eq('id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      await recordAuditLog({
        orgId: body.orgId,
        userId: ctx.user.id,
        userEmail: ctx.user.email,
        action: 'dtf_settings.updated',
        entityType: 'organization',
        entityId: body.orgId,
        metadata: body.dtfSettings,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    logEvent('error', 'api.products.unhandled', {
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
