import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { logEvent } from '@/lib/logger';
import { parseJsonBody, taskMutationSchema } from '@/lib/validation/apiSchemas';

export async function PATCH(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsed = await parseJsonBody(request, taskMutationSchema);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const membership = ctx.memberships.find((m) => m.org_id === body.orgId);
    const isAdmin =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin';

    const hasAccess =
      isAdmin ||
      (body.kind === 'client'
        ? Boolean(membership?.permissions?.clients)
        : Boolean(membership?.permissions?.communications));

    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (body.action === 'snooze' && !body.nextIso) {
      return NextResponse.json(
        { error: 'Не вказано нову дату нагадування' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const nextValue = body.action === 'complete' ? null : body.nextIso!;

    if (body.kind === 'client') {
      const { error } = await admin
        .from('clients')
        .update({ next_follow_up_at: nextValue })
        .eq('id', body.id)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    } else {
      const { error } = await admin
        .from('call_leads')
        .update({ next_call_at: nextValue })
        .eq('id', body.id)
        .eq('org_id', body.orgId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    await recordAuditLog({
      orgId: body.orgId,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      action: `task.${body.action}`,
      entityType: body.kind,
      entityId: body.id,
      metadata: { next_at: nextValue },
    });

    return NextResponse.json({ ok: true, nextIso: nextValue });
  } catch (err) {
    logEvent('error', 'api.tasks.unhandled', {
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
