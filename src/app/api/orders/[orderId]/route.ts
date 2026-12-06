import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { logEvent } from '@/lib/logger';
import { syncOrderToB2B } from '@/lib/b2bSync';
import {
  orderDeleteSchema,
  orderDetailPatchSchema,
  parseJsonBody,
} from '@/lib/validation/apiSchemas';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { orderId } = await params;
    const parsed = await parseJsonBody(request, orderDetailPatchSchema);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const membership = ctx.memberships.find((m) => m.org_id === body.orgId);
    const isAdmin =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin';

    const hasOrderAccess = isAdmin || Boolean(membership?.permissions?.orders);
    const hasCashflowAccess =
      isAdmin || Boolean(membership?.permissions?.cashflow);

    if (body.action === 'record_payment' ? !hasCashflowAccess : !hasOrderAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();

    const { data: orderRow, error: orderFetchErr } = await admin
      .from('orders')
      .select('id, org_id, order_number')
      .eq('id', orderId)
      .eq('org_id', body.orgId)
      .maybeSingle();

    if (orderFetchErr || !orderRow) {
      return NextResponse.json(
        { error: 'Замовлення не знайдено' },
        { status: 404 }
      );
    }

    if (body.action === 'update_deadline') {
      const cleanDeadline = body.deadline ? body.deadline : null;
      const { error } = await admin
        .from('orders')
        .update({
          deadline: cleanDeadline,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, deadline: cleanDeadline });
    }

    if (body.action === 'update_item_mockups') {
      const { error } = await admin
        .from('order_items')
        .update({ attributes: body.attributes })
        .eq('id', body.itemId)
        .eq('order_id', orderId)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'record_payment') {
      const { data: tx, error: txErr } = await admin
        .from('cashflow_transactions')
        .insert({
          org_id: body.orgId,
          type: 'income',
          amount: body.amount,
          category: 'Оплата замовлення',
          order_id: orderId,
          comment: `Оплата по замовленню #${orderRow.order_number}`,
          occurred_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (txErr || !tx) {
        return NextResponse.json(
          { error: txErr?.message || 'Не вдалося записати оплату' },
          { status: 400 }
        );
      }

      await recordAuditLog({
        orgId: body.orgId,
        userId: ctx.user.id,
        userEmail: ctx.user.email,
        action: 'cashflow.income',
        entityType: 'cashflow_transaction',
        entityId: tx.id,
        metadata: {
          order_number: orderRow.order_number,
          amount: body.amount,
          category: 'Оплата замовлення',
        },
      });

      return NextResponse.json({ ok: true, payment: tx });
    }

    // action === 'save_order'
    const cleanDeadline = body.deadline ? body.deadline : null;
    const { error: updErr } = await admin
      .from('orders')
      .update({
        warehouse_id: body.warehouseId || null,
        ttn: body.ttn || null,
        delivery_city: body.deliveryCity || null,
        delivery_warehouse: body.deliveryWarehouse || null,
        notes: body.notes || null,
        deadline: cleanDeadline,
        total_amount: body.totalAmount,
        total_cost: body.totalCost,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId)
      .eq('org_id', body.orgId);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    await admin
      .from('order_items')
      .delete()
      .eq('order_id', orderId)
      .eq('org_id', body.orgId);

    let insertedItems: Array<{ id: string; attributes: Record<string, string> | null }> = [];
    let insertedBrandings: unknown[] = [];

    if (body.items.length > 0) {
      const { data: itemsData, error: itemsErr } = await admin
        .from('order_items')
        .insert(
          body.items.map((it) => ({
            org_id: body.orgId,
            order_id: orderId,
            product_id: it.product_id || null,
            name: it.name,
            qty: it.qty,
            unit_price: it.unit_price,
            unit_cost: it.unit_cost,
            attributes: it.attributes,
          }))
        )
        .select('id, attributes');

      if (itemsErr) {
        return NextResponse.json({ error: itemsErr.message }, { status: 400 });
      }

      insertedItems = (itemsData || []) as Array<{
        id: string;
        attributes: Record<string, string> | null;
      }>;

      const brandingRows: Array<Record<string, unknown>> = [];
      body.items.forEach((it, idx) => {
        const orderItemId = insertedItems[idx]?.id;
        if (!orderItemId) return;
        for (const b of it.brandings) {
          brandingRows.push({
            org_id: body.orgId,
            order_item_id: orderItemId,
            method: b.method,
            print_zone_id: b.print_zone_id || null,
            print_option_id: b.print_option_id || null,
            zone_name: b.zone_name,
            width_cm: b.width_cm ?? null,
            height_cm: b.height_cm ?? null,
            roll_meters: b.roll_meters ?? null,
            film_cost_total: b.film_cost_total ?? 0,
            press_cost_total: b.press_cost_total ?? 0,
            unit_cost: b.unit_cost,
            unit_price: b.unit_price,
          });
        }
      });

      if (brandingRows.length > 0) {
        const { data: brData } = await admin
          .from('order_item_brandings')
          .insert(brandingRows)
          .select('*');
        if (brData) insertedBrandings = brData;
      }
    }

    await recordAuditLog({
      orgId: body.orgId,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      action: 'order.updated',
      entityType: 'order',
      entityId: orderId,
      metadata: {
        order_number: orderRow.order_number,
        total_amount: body.totalAmount,
        total_cost: body.totalCost,
      },
    });

    await syncOrderToB2B(admin, {
      orgId: body.orgId,
      orderId,
      ttn: body.ttn || '',
    });

    return NextResponse.json({
      ok: true,
      insertedItems,
      brandings: insertedBrandings,
    });
  } catch (err) {
    logEvent('error', 'Order detail PATCH failed', {
      route: '/api/orders/[orderId]',
      userId: ctx.user.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: 'Внутрішня помилка сервера' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { orderId } = await params;
    const parsed = await parseJsonBody(request, orderDeleteSchema);
    if (!parsed.ok) return parsed.response;

    const { orgId } = parsed.data;
    const membership = ctx.memberships.find((m) => m.org_id === orgId);
    const canDelete =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin';

    if (!canDelete) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: orderRow } = await admin
      .from('orders')
      .select('id, order_number')
      .eq('id', orderId)
      .eq('org_id', orgId)
      .maybeSingle();

    if (!orderRow) {
      return NextResponse.json(
        { error: 'Замовлення не знайдено' },
        { status: 404 }
      );
    }

    const { error } = await admin
      .from('orders')
      .delete()
      .eq('id', orderId)
      .eq('org_id', orgId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await recordAuditLog({
      orgId,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      action: 'order.deleted',
      entityType: 'order',
      entityId: orderId,
      metadata: { order_number: orderRow.order_number },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logEvent('error', 'Order DELETE failed', {
      route: '/api/orders/[orderId]',
      userId: ctx.user.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: 'Внутрішня помилка сервера' },
      { status: 500 }
    );
  }
}
