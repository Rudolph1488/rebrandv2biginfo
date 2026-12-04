import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendOrgPushNotification } from '@/lib/push';
import { recordAuditLog } from '@/lib/audit';
import { extractMockupUrls } from '@/lib/mockups';

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { orgId, orderId, newStatusId, deadline } = (await request.json()) as {
      orgId: string;
      orderId: string;
      newStatusId: string;
      deadline?: string | null;
    };

    const membership = ctx.memberships.find((m) => m.org_id === orgId);
    const hasAccess =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin' ||
      Boolean(membership?.permissions?.orders);

    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();

    // Foolproof guard: require mockup & shipping deadline before moving past initial "Нове" stage (except "Скасовано")
    const [{ data: stagesCheck }, { data: orderMeta }, { data: orderItemsMeta }] =
      await Promise.all([
        admin
          .from('order_statuses')
          .select('id, name, position, is_final')
          .eq('org_id', orgId)
          .order('position', { ascending: true }),
        admin
          .from('orders')
          .select('id, deadline')
          .eq('id', orderId)
          .eq('org_id', orgId)
          .maybeSingle(),
        admin
          .from('order_items')
          .select('id, attributes')
          .eq('order_id', orderId),
      ]);

    if (!orderMeta) {
      return NextResponse.json(
        { error: 'Замовлення не знайдено' },
        { status: 404 }
      );
    }

    const cleanDeadline = deadline?.trim() || null;
    if (cleanDeadline) {
      await admin
        .from('orders')
        .update({ deadline: cleanDeadline })
        .eq('id', orderId)
        .eq('org_id', orgId);
    }

    const targetStageCheck = (stagesCheck || []).find(
      (s) => s.id === newStatusId
    );
    const hasMockup = Boolean(
      (orderItemsMeta || []).some(
        (it) => extractMockupUrls(it.attributes as Record<string, unknown> | null).length > 0
      )
    );
    const effectiveDeadline = cleanDeadline || orderMeta.deadline;

    const isFinalTarget =
      Boolean(targetStageCheck?.is_final) ||
      Boolean(
        targetStageCheck?.name &&
          /виконан|отриман|завершен/i.test(targetStageCheck.name)
      );

    if (
      targetStageCheck &&
      targetStageCheck.position > 0 &&
      !/скасов/i.test(targetStageCheck.name)
    ) {
      if (!hasMockup && !isFinalTarget) {
        return NextResponse.json(
          {
            error: `Прикріпіть хоча б один макет перед переведенням у «${targetStageCheck.name}»`,
            code: 'MOCKUP_REQUIRED',
          },
          { status: 400 }
        );
      }

      if (!effectiveDeadline) {
        return NextResponse.json(
          {
            error: `Вкажіть дедлайн відвантаження перед переведенням у «${targetStageCheck.name}»`,
            code: 'DEADLINE_REQUIRED',
          },
          { status: 400 }
        );
      }
    }

    let orderNumber: number | null = null;
    let finalStockDeducted = false;
    let deductedNow = false;

    const { data: rpcRes, error: rpcErr } = await admin.rpc(
      'deduct_order_stock_atomic',
      {
        p_org_id: orgId,
        p_order_id: orderId,
        p_new_status_id: newStatusId,
        p_user_id: ctx.user.id,
      }
    );

    if (
      !rpcErr &&
      rpcRes &&
      typeof rpcRes === 'object' &&
      'ok' in rpcRes
    ) {
      const result = rpcRes as {
        ok: boolean;
        status?: number;
        error?: string;
        order_number?: number;
        stock_deducted?: boolean;
        deducted_now?: boolean;
      };
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error || 'Помилка оновлення статусу' },
          { status: result.status || 400 }
        );
      }
      orderNumber = result.order_number ?? null;
      finalStockDeducted = Boolean(result.stock_deducted);
      deductedNow = Boolean(result.deducted_now);
    } else if (
      rpcErr &&
      rpcErr.code !== 'PGRST202' &&
      rpcErr.code !== '42883' &&
      !/PGRST202|42883|does not exist|schema cache|Could not find the function/i.test(
        rpcErr.message || ''
      )
    ) {
      return NextResponse.json({ error: rpcErr.message }, { status: 400 });
    } else {
      // Fallback if 0015_atomic_stock_deduction.sql hasn't been executed yet
      const { data: order, error: ordErr } = await admin
        .from('orders')
        .select('id, order_number, warehouse_id, stock_deducted')
        .eq('id', orderId)
        .eq('org_id', orgId)
        .single();

      if (ordErr || !order) {
        return NextResponse.json(
          { error: 'Замовлення не знайдено' },
          { status: 404 }
        );
      }
      orderNumber = order.order_number;

      if (order.warehouse_id && !order.stock_deducted) {
        const { data: warehouse } = await admin
          .from('warehouses')
          .select('id, name, allow_negative_stock, auto_deduct_status_id')
          .eq('id', order.warehouse_id)
          .single();

        if (warehouse && warehouse.auto_deduct_status_id === newStatusId) {
          const { data: orderItems } = await admin
            .from('order_items')
            .select('product_id, name, qty')
            .eq('order_id', order.id)
            .not('product_id', 'is', null);

          const validItems = orderItems || [];

          if (!warehouse.allow_negative_stock && validItems.length > 0) {
            for (const item of validItems) {
              const { data: stockRow } = await admin
                .from('warehouse_stock')
                .select('quantity')
                .eq('warehouse_id', warehouse.id)
                .eq('product_id', item.product_id)
                .maybeSingle();

              const avail = Number(stockRow?.quantity ?? 0);
              if (avail < Number(item.qty)) {
                return NextResponse.json(
                  {
                    error: `Недостатньо «${item.name}» на складі «${warehouse.name}» (доступно: ${avail}, потрібно: ${item.qty}).`,
                  },
                  { status: 400 }
                );
              }
            }
          }

          for (const item of validItems) {
            const { data: stockRow } = await admin
              .from('warehouse_stock')
              .select('quantity')
              .eq('warehouse_id', warehouse.id)
              .eq('product_id', item.product_id)
              .maybeSingle();

            const nextQty = Number(stockRow?.quantity ?? 0) - Number(item.qty);

            await admin.from('warehouse_stock').upsert(
              {
                org_id: orgId,
                warehouse_id: warehouse.id,
                product_id: item.product_id,
                quantity: nextQty,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'warehouse_id,product_id' }
            );

            await admin.from('stock_movements').insert({
              org_id: orgId,
              type: 'order_deduction',
              warehouse_id: warehouse.id,
              product_id: item.product_id,
              quantity: Number(item.qty),
              order_id: order.id,
              comment: `Автосписання по замовленню #${order.order_number}`,
              created_by: ctx.user.id,
            });
          }

          deductedNow = true;
        }
      }

      finalStockDeducted = Boolean(order.stock_deducted) || deductedNow;

      await admin
        .from('orders')
        .update({
          status_id: newStatusId,
          stock_deducted: finalStockDeducted,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);
    }

    // Load stages to resolve stage name for audit log & production push
    const { data: orgStages } = await admin
      .from('order_statuses')
      .select('id, name')
      .eq('org_id', orgId)
      .order('position', { ascending: true });

    const targetStage = (orgStages || []).find((s) => s.id === newStatusId);

    await recordAuditLog({
      orgId,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      action: deductedNow ? 'order.status_and_deduct' : 'order.status_changed',
      entityType: 'order',
      entityId: orderId,
      metadata: {
        order_number: orderNumber,
        new_status_id: newStatusId,
        stage_name: targetStage?.name || null,
        deducted_now: deductedNow,
      },
    });

    if (orgStages && orgStages.length >= 2 && orgStages[1].id === newStatusId) {
      await sendOrgPushNotification({
        orgId,
        targetPermission: 'production',
        eventType: 'production_new_task',
        title: `🏭 Нова заявка #${orderNumber ?? ''}`,
        body: `Замовлення переведено в «${orgStages[1].name}»`,
        url: membership?.organization?.slug
          ? `/w/${membership.organization.slug}/production`
          : '/',
      });
    }

    return NextResponse.json({
      ok: true,
      stockDeducted: finalStockDeducted,
      deductedNow,
    });
  } catch (err) {
    console.error('Order status update error:', err);
    return NextResponse.json(
      { error: 'Внутрішня помилка сервера' },
      { status: 500 }
    );
  }
}
