import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { parseJsonBody, settingsStatusesSchema } from '@/lib/validation/apiSchemas';

interface IncomingStage {
  id?: string;
  name: string;
  color: string;
  is_final: boolean;
}

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const parsed = await parseJsonBody(request, settingsStatusesSchema);
    if (!parsed.ok) return parsed.response;
    const { orgId, statuses, removedIds } = parsed.data;

    const membership = ctx.memberships.find((m) => m.org_id === orgId);
    const hasAccess =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin' ||
      Boolean(membership?.permissions?.settings);

    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();

    if (removedIds && removedIds.length > 0) {
      const { error: delErr } = await admin
        .from('order_statuses')
        .delete()
        .eq('org_id', orgId)
        .in('id', removedIds);
      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 400 });
      }
    }

    const saved: IncomingStage[] = [];
    for (let idx = 0; idx < statuses.length; idx++) {
      const s = statuses[idx];
      if (s.id) {
        const { error: updErr } = await admin
          .from('order_statuses')
          .update({
            name: s.name.trim() || `Етап ${idx + 1}`,
            color: s.color || '#64748b',
            position: idx,
            is_final: Boolean(s.is_final),
          })
          .eq('id', s.id)
          .eq('org_id', orgId);

        if (updErr) {
          return NextResponse.json({ error: updErr.message }, { status: 400 });
        }
        saved.push(s);
      } else {
        const uniqueSlug = `stage_${Date.now()}_${idx}`;
        const { data: inserted, error: insErr } = await admin
          .from('order_statuses')
          .insert({
            org_id: orgId,
            name: s.name.trim() || `Етап ${idx + 1}`,
            slug: uniqueSlug,
            color: s.color || '#64748b',
            position: idx,
            is_final: Boolean(s.is_final),
          })
          .select('id')
          .single();

        if (insErr) {
          return NextResponse.json({ error: insErr.message }, { status: 400 });
        }
        saved.push({ ...s, id: inserted.id });
      }
    }

    await recordAuditLog({
      orgId,
      userId: ctx.user.id,
      userEmail: ctx.user.email,
      action: 'settings.statuses_updated',
      entityType: 'order_statuses',
      metadata: { count: saved.length },
    });

    return NextResponse.json({ ok: true, statuses: saved });
  } catch (err) {
    console.error('Save statuses error:', err);
    return NextResponse.json(
      { error: 'Внутрішня помилка сервера' },
      { status: 500 }
    );
  }
}
