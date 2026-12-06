import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fetchAllFromQuery } from '@/lib/fetchAllOrgProducts';
import TasksClient from './TasksClient';

export const dynamic = 'force-dynamic';

export default async function TasksPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { org, user, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (
    !isAdmin &&
    !permissions.orders &&
    !permissions.clients &&
    !permissions.communications
  ) {
    redirect(`/w/${org.slug}`);
  }

  const supabase = await createClient();

  const [followUpClientsData, callbackLeadsData, statusesRes, ordersData] =
    await Promise.all([
      fetchAllFromQuery(() =>
        supabase
          .from('clients')
          .select('id, contact_person, company_name, phone, segment, next_follow_up_at')
          .eq('org_id', org.id)
          .not('next_follow_up_at', 'is', null)
          .order('next_follow_up_at', { ascending: true })
      ),
      fetchAllFromQuery(() => {
        let q = supabase
          .from('call_leads')
          .select('id, company_name, contact_person, phone, status, notes, next_call_at')
          .eq('org_id', org.id)
          .in('status', ['callback', 'interested'])
          .not('next_call_at', 'is', null)
          .order('next_call_at', { ascending: true });
        if (!isAdmin) q = q.eq('assigned_to', user.id);
        return q;
      }),
      supabase
        .from('order_statuses')
        .select('id, name, color, is_final')
        .eq('org_id', org.id),
      fetchAllFromQuery<{
        id: string;
        order_number: number;
        status_id: string | null;
        total_amount: number | null;
        deadline: string;
        client: { contact_person?: string | null; phone?: string | null } | Array<{ contact_person?: string | null; phone?: string | null }> | null;
      }>(() =>
        supabase
          .from('orders')
          .select(
            'id, order_number, status_id, total_amount, deadline, client:clients(contact_person, phone)'
          )
          .eq('org_id', org.id)
          .not('deadline', 'is', null)
          .order('deadline', { ascending: true })
      ),
    ]);

  const finalStatusIds = new Set(
    (statusesRes.data || [])
      .filter((s) => s.is_final || /скасов|отриман|виконан/i.test(s.name))
      .map((s) => s.id as string)
  );
  const statusMap = new Map(
    (statusesRes.data || []).map((s) => [
      s.id as string,
      { name: s.name as string, color: s.color as string },
    ])
  );

  const activeDeadlineOrders = ordersData
    .filter((o) => !o.status_id || !finalStatusIds.has(o.status_id))
    .map((o) => {
      const c = Array.isArray(o.client) ? o.client[0] : o.client;
      const st = o.status_id ? statusMap.get(o.status_id) : undefined;
      return {
        id: o.id as string,
        orderNumber: o.order_number as number,
        deadline: o.deadline as string,
        totalAmount: Number(o.total_amount || 0),
        statusName: st?.name || 'В роботі',
        statusColor: st?.color || org.primary_color,
        clientName: (c?.contact_person as string | null) || 'Без клієнта',
        clientPhone: (c?.phone as string | null) || null,
      };
    });

  return (
    <TasksClient
      org={org}
      initialClientTasks={followUpClientsData as never[]}
      initialLeadTasks={callbackLeadsData as never[]}
      deadlineOrders={activeDeadlineOrders}
    />
  );
}
