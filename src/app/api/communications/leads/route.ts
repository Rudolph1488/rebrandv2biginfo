import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizePhoneDigits } from '@/lib/phone';

interface ImportLeadInput {
  company_name: string;
  contact_person?: string;
  phone?: string;
  address?: string;
  city?: string;
  website?: string;
  notes?: string;
}

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as
      | {
          action: 'import';
          orgId: string;
          campaignId: string;
          rows: ImportLeadInput[];
        }
      | {
          action: 'distribute';
          orgId: string;
          campaignId: string;
          memberUserIds: string[];
        }
      | {
          action: 'update_outcome';
          orgId: string;
          leadId: string;
          status:
            | 'new'
            | 'no_answer'
            | 'callback'
            | 'interested'
            | 'rejected'
            | 'converted';
          notes?: string | null;
          rejection_reason?: string | null;
          next_call_at?: string | null;
          contact_person?: string | null;
        };

    const { orgId } = body;
    const membership = ctx.memberships.find((m) => m.org_id === orgId);
    const isAdmin =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin';
    const hasAccess =
      isAdmin || Boolean(membership?.permissions?.communications);

    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();
    const now = new Date().toISOString();

    if (body.action === 'import') {
      const { campaignId, rows } = body;
      if (!campaignId || !Array.isArray(rows) || rows.length === 0) {
        return NextResponse.json(
          { error: 'Немає рядків для імпорту' },
          { status: 400 }
        );
      }

      const { data: existing } = await admin
        .from('call_leads')
        .select('phone_normalized')
        .eq('org_id', orgId);

      const seenPhones = new Set(
        (existing || [])
          .map((e) => e.phone_normalized)
          .filter((v): v is string => Boolean(v))
      );

      const toInsert: Array<Record<string, unknown>> = [];
      let skippedDuplicates = 0;

      for (const r of rows) {
        const companyName = String(r.company_name || '').trim();
        if (!companyName) continue;

        const phone = r.phone ? String(r.phone).trim() : null;
        const phoneNorm = normalizePhoneDigits(phone);

        if (phoneNorm && seenPhones.has(phoneNorm)) {
          skippedDuplicates++;
          continue;
        }
        if (phoneNorm) seenPhones.add(phoneNorm);

        toInsert.push({
          org_id: orgId,
          campaign_id: campaignId,
          company_name: companyName,
          contact_person: r.contact_person?.trim() || null,
          phone,
          phone_normalized: phoneNorm,
          address: r.address?.trim() || null,
          city: r.city?.trim() || null,
          website: r.website?.trim() || null,
          notes: r.notes?.trim() || null,
          status: 'new',
        });
      }

      let inserted: unknown[] = [];
      if (toInsert.length > 0) {
        const { data: created, error } = await admin
          .from('call_leads')
          .insert(toInsert)
          .select('*');
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
        inserted = created || [];
      }

      return NextResponse.json({
        ok: true,
        insertedCount: inserted.length,
        skippedDuplicates,
        leads: inserted,
      });
    }

    if (body.action === 'distribute') {
      if (!isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const { campaignId, memberUserIds } = body;
      if (!campaignId || !memberUserIds?.length) {
        return NextResponse.json(
          { error: 'Оберіть хоча б одного менеджера' },
          { status: 400 }
        );
      }

      const { data: unassigned } = await admin
        .from('call_leads')
        .select('id')
        .eq('org_id', orgId)
        .eq('campaign_id', campaignId)
        .is('assigned_to', null)
        .in('status', ['new', 'no_answer', 'callback']);

      const list = unassigned || [];
      if (list.length === 0) {
        return NextResponse.json({ ok: true, assignedCount: 0 });
      }

      await Promise.all(
        list.map((lead, idx) =>
          admin
            .from('call_leads')
            .update({
              assigned_to: memberUserIds[idx % memberUserIds.length],
              updated_at: now,
            })
            .eq('id', lead.id)
            .eq('org_id', orgId)
        )
      );

      return NextResponse.json({ ok: true, assignedCount: list.length });
    }

    if (body.action === 'update_outcome') {
      const {
        leadId,
        status,
        notes,
        rejection_reason,
        next_call_at,
        contact_person,
      } = body;

      const { data: lead } = await admin
        .from('call_leads')
        .select('*')
        .eq('id', leadId)
        .eq('org_id', orgId)
        .single();

      if (!lead) {
        return NextResponse.json(
          { error: 'Контакт не знайдено' },
          { status: 404 }
        );
      }

      let convertedClientId: string | null = lead.converted_client_id || null;
      if (status === 'converted' && !convertedClientId) {
        const { data: clientRow } = await admin
          .from('clients')
          .insert({
            org_id: orgId,
            contact_person:
              contact_person?.trim() ||
              lead.contact_person ||
              lead.company_name,
            company_name: lead.company_name,
            phone: lead.phone || null,
            np_city_name: lead.city || null,
            notes: notes?.trim() || lead.notes || null,
            updated_at: now,
          })
          .select('id')
          .single();

        if (clientRow?.id) {
          convertedClientId = clientRow.id;
        }
      }

      const { data: updated, error: updateErr } = await admin
        .from('call_leads')
        .update({
          status,
          notes: notes !== undefined ? notes : lead.notes,
          rejection_reason:
            status === 'rejected' ? rejection_reason || null : null,
          next_call_at:
            next_call_at !== undefined ? next_call_at : lead.next_call_at,
          contact_person:
            contact_person !== undefined
              ? contact_person
              : lead.contact_person,
          last_called_at: now,
          last_called_by: ctx.user.id,
          attempts_count: Number(lead.attempts_count || 0) + 1,
          converted_client_id: convertedClientId,
          updated_at: now,
        })
        .eq('id', leadId)
        .eq('org_id', orgId)
        .select('*')
        .single();

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 });
      }

      return NextResponse.json({ ok: true, lead: updated });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('Communications leads API error:', err);
    return NextResponse.json(
      { error: 'Помилка обробки запиту' },
      { status: 500 }
    );
  }
}
