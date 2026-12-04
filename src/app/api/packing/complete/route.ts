import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { sendOrgPushNotification } from '@/lib/push';
import { packingCompleteSchema, parseJsonBody } from '@/lib/validation/apiSchemas';

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsed = await parseJsonBody(request, packingCompleteSchema);
    if (!parsed.ok) return parsed.response;
    const { orgId, orderId, action } = parsed.data;

    const membership = ctx.memberships.find((m) => m.org_id === orgId);
    const hasAccess =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin' ||
      membership?.role === 'producer' ||
      Boolean(membership?.permissions?.orders) ||
      Boolean(membership?.permissions?.production);

    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();

    const [{ data: order }, { data: stages }] = await Promise.all([
      admin
        .from('orders')
        .select('id, order_number, status_id')
        .eq('id', orderId)
        .eq('org_id', orgId)
        .single(),
      admin
        .from('order_statuses')
        .select('id, name, position, is_final')
        .eq('org_id', orgId)
        .order('position', { ascending: true }),
    ]);

    if (!order) {
      return NextResponse.json(
        { error: 'Замовлення не знайдено' },
        { status: 404 }
      );
    }

    const stageList = stages || [];
    let targetStage =
      action === 'ship'
        ? stageList.find((s) => /відправ|ттн|нп/i.test(s.name))
        : stageList.find((s) => /^упакован/i.test(s.name.trim())) ||
          stageList.find((s) => /упаков/i.test(s.name));

    if (!targetStage) {
      const currIdx = stageList.findIndex((s) => s.id === order.status_id);
      if (currIdx >= 0 && currIdx + 1 < stageList.length) {
        targetStage = stageList[currIdx + 1];
      }
    }

    if (!targetStage) {
      return NextResponse.json(
        { error: 'Не знайдено відповідний етап у Налаштуваннях' },
        { status: 400 }
      );
    }

    // Move order via atomic stock deduction RPC (with fallback)
    const { data: rpcRes, error: rpcErr } = await admin.rpc(
      'deduct_order_stock_atomic',
      {
        p_org_id: orgId,
        p_order_id: orderId,
        p_new_status_id: targetStage.id,
        p_user_id: ctx.user.id,
      }
    );

    if (rpcErr) {
      const isMissing =
        rpcErr.code === 'PGRST202' ||
        rpcErr.code === '42883' ||
        /PGRST202|42883|does not exist|schema cache|Could not find the function/i.test(
          rpcErr.message || ''
        );
      if (!isMissing) {
        return NextResponse.json({ error: rpcErr.message }, { status: 400 });
      }
      await admin
        .from('orders')
        .update({
          status_id: targetStage.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId)
        .eq('org_id', orgId);
    } else if (
      rpcRes &&
      typeof rpcRes === 'object' &&
      'ok' in rpcRes &&
      !(rpcRes as { ok: boolean }).ok
    ) {
      const r = rpcRes as { error?: string; status?: number };
      return NextResponse.json(
        { error: r.error || 'Помилка переведення етапу' },
        { status: r.status || 400 }
      );
    }

    await recordAuditLog({
      orgId,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      action: action === 'ship' ? 'packing.shipped' : 'packing.packed',
      entityType: 'order',
      entityId: orderId,
      metadata: {
        order_number: order.order_number,
        target_stage_name: targetStage.name,
      },
    });

    if (action === 'pack') {
      await sendOrgPushNotification({
        orgId,
        targetPermission: 'orders',
        eventType: 'order_packed',
        title: `📦 Замовлення #${order.order_number} упаковано`,
        body: `Готово до відправки (${targetStage.name})`,
        url: membership?.organization?.slug
          ? `/w/${membership.organization.slug}/orders/${orderId}`
          : '/',
      });
    }

    return NextResponse.json({
      ok: true,
      targetStatusId: targetStage.id,
      targetStatusName: targetStage.name,
    });
  } catch (err) {
    console.error('Packing complete error:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
