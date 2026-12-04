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
        category?: string;
        rows: ImportLeadInput[];
      }
      | {
        action: 'import_from_clients';
        orgId: string;
        campaignId: string;
        segment?: string | null;
        clientIds?: string[];
      }
      | {
        action: 'distribute';
        orgId: string;
        campaignId: string;
        memberUserIds: string[];
        limitPerManager?: number | null;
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
      const { campaignId, rows, category } = body;
      if (!campaignId || !Array.isArray(rows) || rows.length === 0) {
        return NextResponse.json(
          { error: 'Немає рядків для імпорту' },
          { status: 400 }
        );
      }

      const [{ data: existing }, { data: campRow }] = await Promise.all([
        admin
          .from('call_leads')
          .select('phone_normalized')
          .eq('org_id', orgId),
        admin
          .from('call_campaigns')
          .select('id, category')
          .eq('id', campaignId)
          .eq('org_id', orgId)
          .maybeSingle(),
      ]);

      const effectiveCategory = category?.trim() || campRow?.category || null;
      if (campRow && !campRow.category && effectiveCategory) {
        await admin
          .from('call_campaigns')
          .update({ category: effectiveCategory })
          .eq('id', campaignId)
          .eq('org_id', orgId);
      }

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
          category: effectiveCategory,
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

    if (body.action === 'import_from_clients') {
      if (!isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const { campaignId, segment, clientIds } = body;
      if (!campaignId) {
        return NextResponse.json(
          { error: 'Оберіть кампанію обдзвону' },
          { status: 400 }
        );
      }

      let clientsQuery = admin
        .from('clients')
        .select('id, contact_person, company_name, phone, np_city_name, notes, segment')
        .eq('org_id', orgId);

      if (Array.isArray(clientIds) && clientIds.length > 0) {
        clientsQuery = clientsQuery.in('id', clientIds);
      } else if (segment === '__empty__') {
        clientsQuery = clientsQuery.is('segment', null);
      } else if (segment && segment !== '__all__') {
        clientsQuery = clientsQuery.eq('segment', segment);
      }

      const [{ data: clientRows, error: clientsErr }, { data: existing }, { data: campRow }] =
        await Promise.all([
          clientsQuery,
          admin
            .from('call_leads')
            .select('phone_normalized, converted_client_id')
            .eq('org_id', orgId)
            .eq('campaign_id', campaignId),
          admin
            .from('call_campaigns')
            .select('category')
            .eq('id', campaignId)
            .eq('org_id', orgId)
            .maybeSingle(),
        ]);

      if (clientsErr) {
        return NextResponse.json({ error: clientsErr.message }, { status: 500 });
      }

      const seenPhones = new Set(
        (existing || [])
          .map((e) => e.phone_normalized)
          .filter((p): p is string => Boolean(p))
      );
      const seenClientIds = new Set(
        (existing || [])
          .map((e) => e.converted_client_id)
          .filter((id): id is string => Boolean(id))
      );

      let skippedDuplicates = 0;
      const toInsert: Record<string, unknown>[] = [];
      for (const c of clientRows || []) {
        if (seenClientIds.has(c.id)) {
          skippedDuplicates += 1;
          continue;
        }
        const phone = c.phone?.trim() || null;
        const phoneNorm = phone ? normalizePhoneDigits(phone) : null;
        if (phoneNorm && seenPhones.has(phoneNorm)) {
          skippedDuplicates += 1;
          continue;
        }
        if (phoneNorm) seenPhones.add(phoneNorm);
        seenClientIds.add(c.id);

        const displayName =
          c.company_name?.trim() || c.contact_person?.trim() || 'Клієнт';
        toInsert.push({
          org_id: orgId,
          campaign_id: campaignId,
          category: c.segment?.trim() || campRow?.category?.trim() || null,
          company_name: displayName,
          contact_person: c.contact_person?.trim() || null,
          phone,
          phone_normalized: phoneNorm,
          city: c.np_city_name?.trim() || null,
          notes: c.notes?.trim() || null,
          converted_client_id: c.id,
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
      const { campaignId, memberUserIds, limitPerManager } = body;
      if (!campaignId || !memberUserIds?.length) {
        return NextResponse.json(
          { error: 'Оберіть хоча б одного менеджера' },
          { status: 400 }
        );
      }

      // Grant selected managers access to this campaign
      const { data: campRow } = await admin
        .from('call_campaigns')
        .select('assigned_user_ids')
        .eq('id', campaignId)
        .eq('org_id', orgId)
        .maybeSingle();

      const existingIds = Array.isArray(campRow?.assigned_user_ids)
        ? (campRow.assigned_user_ids as string[])
        : [];
      const mergedIds = Array.from(new Set([...existingIds, ...memberUserIds]));
      await admin
        .from('call_campaigns')
        .update({ assigned_user_ids: mergedIds })
        .eq('id', campaignId)
        .eq('org_id', orgId);

      const { data: unassigned } = await admin
        .from('call_leads')
        .select('id')
        .eq('org_id', orgId)
        .eq('campaign_id', campaignId)
        .is('assigned_to', null)
        .in('status', ['new', 'no_answer', 'callback']);

      const maxTotal =
        limitPerManager && limitPerManager > 0
          ? limitPerManager * memberUserIds.length
          : (unassigned || []).length;
      const list = (unassigned || []).slice(0, maxTotal);
      if (list.length === 0) {
        return NextResponse.json({
          ok: true,
          assignedCount: 0,
          assignedUserIds: mergedIds,
        });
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

      return NextResponse.json({
        ok: true,
        assignedCount: list.length,
        assignedUserIds: mergedIds,
      });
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

      if (convertedClientId) {
        const outcomeLabels: Record<string, string> = {
          new: 'Новий',
          no_answer: 'Недодзвон',
          callback: 'Передзвонити',
          interested: 'Цікавить / КП',
          rejected: 'Відмова',
          converted: 'Передано в клієнти',
        };
        try {
          await Promise.all([
            admin
              .from('clients')
              .update({
                last_contacted_at: now,
                ...(next_call_at ? { next_follow_up_at: next_call_at } : {}),
              })
              .eq('id', convertedClientId)
              .eq('org_id', orgId),
            admin.from('client_interactions').insert({
              org_id: orgId,
              client_id: convertedClientId,
              user_id: ctx.user.id,
              channel: 'call',
              direction: 'outbound',
              outcome: outcomeLabels[status] || status,
              summary:
                notes?.trim() ||
                rejection_reason?.trim() ||
                `Дзвінок з обдзвону: ${outcomeLabels[status] || status}`,
              next_follow_up_at: next_call_at || null,
            }),
          ]);
        } catch {
          // ignore if 0022_client_interactions migration hasn't been applied yet
        }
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
