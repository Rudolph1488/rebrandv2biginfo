import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fetchAllFromQuery } from '@/lib/fetchAllOrgProducts';
import PackingClient from './PackingClient';
import type { OrderStatus } from '@/types/crm';

export const dynamic = 'force-dynamic';

export default async function PackingPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { org, membership, isAdmin, permissions } =
    await requireOrgAccess(orgSlug);

  const canAccess =
    isAdmin ||
    permissions.orders ||
    Boolean(permissions.production) ||
    membership.role === 'producer';

  if (!canAccess) {
    redirect(`/w/${org.slug}`);
  }

  const supabase = await createClient();

  const [statusesRes, ordersData] = await Promise.all([
    supabase
      .from('order_statuses')
      .select('*')
      .eq('org_id', org.id)
      .order('position', { ascending: true }),
    fetchAllFromQuery<{
      id: string;
      order_number: number;
      status_id: string | null;
      production_status: string | null;
      deadline: string | null;
      delivery_city: string | null;
      delivery_warehouse: string | null;
      ttn: string | null;
      notes: string | null;
      created_at: string;
      client: unknown;
      order_items: unknown[];
    }>(() =>
      supabase
        .from('orders')
        .select(
          'id, order_number, status_id, production_status, deadline, delivery_city, delivery_warehouse, ttn, notes, created_at, client:clients(contact_person, phone), order_items(id, name, qty, attributes)'
        )
        .eq('org_id', org.id)
        .order('deadline', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: true })
    ),
  ]);

  const statuses = (statusesRes.data || []) as OrderStatus[];
  const finalIds = new Set(statuses.filter((s) => s.is_final).map((s) => s.id));
  const shipStageIds = new Set(
    statuses
      .filter((s) => /відправ|ттн|отриман|скасов/i.test(s.name))
      .map((s) => s.id)
  );

  const activeOrders = ordersData
    .filter(
      (o) => !o.status_id || (!finalIds.has(o.status_id) && !shipStageIds.has(o.status_id))
    )
    .map((o) => ({
      ...o,
      client: Array.isArray(o.client) ? o.client[0] : o.client,
    }));

  return (
    <PackingClient
      org={org}
      statuses={statuses}
      initialOrders={activeOrders as never}
    />
  );
}
