import { notFound, redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import ClientDossierClient from './ClientDossierClient';
import type { ClientRecord, OrderRecord, OrderStatus } from '@/types/crm';

export default async function ClientDossierPage({
  params,
}: {
  params: Promise<{ orgSlug: string; clientId: string }>;
}) {
  const { orgSlug, clientId } = await params;
  const { org, user, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (!isAdmin && !permissions.clients) {
    redirect(`/w/${org.slug}`);
  }

  const canViewCost = isAdmin || permissions.view_cost_price;
  const supabase = await createClient();

  const [
    clientRes,
    ordersRes,
    statusesRes,
    campaignsRes,
    interactionsRes,
    linkedLeadsRes,
    segCatalogRes,
  ] = await Promise.all([
    supabase
      .from('clients')
      .select('*')
      .eq('id', clientId)
      .eq('org_id', org.id)
      .single(),
    supabase
      .from('orders')
      .select(
        'id, org_id, order_number, status_id, source_name, total_amount, total_cost, ttn, delivery_city, delivery_warehouse, notes, created_at'
      )
      .eq('org_id', org.id)
      .eq('client_id', clientId)
      .order('created_at', { ascending: false }),
    supabase
      .from('order_statuses')
      .select('*')
      .eq('org_id', org.id)
      .order('position', { ascending: true }),
    isAdmin
      ? supabase
          .from('call_campaigns')
          .select('id, name')
          .eq('org_id', org.id)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase
      .from('client_interactions')
      .select('id, channel, direction, outcome, summary, next_follow_up_at, created_at')
      .eq('org_id', org.id)
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('call_leads')
      .select('id, status, notes, last_called_at, attempts_count, created_at')
      .eq('org_id', org.id)
      .eq('converted_client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('client_segments')
      .select('name')
      .eq('org_id', org.id)
      .order('position', { ascending: true })
      .order('name', { ascending: true }),
  ]);

  if (!clientRes.data) {
    notFound();
  }

  const clientOrders = (ordersRes.data || []) as unknown as OrderRecord[];
  let paidTotal = 0;
  if (clientOrders.length > 0) {
    const { data: txRows } = await supabase
      .from('cashflow_transactions')
      .select('amount')
      .eq('org_id', org.id)
      .eq('type', 'income')
      .in(
        'order_id',
        clientOrders.map((o) => o.id)
      );
    paidTotal = (txRows || []).reduce((s, t) => s + Number(t.amount || 0), 0);
  }

  return (
    <ClientDossierClient
      org={org}
      currentUserId={user.id}
      initialClient={clientRes.data as ClientRecord}
      orders={clientOrders}
      statuses={(statusesRes.data || []) as OrderStatus[]}
      canViewCost={canViewCost}
      canDelete={isAdmin}
      campaigns={(campaignsRes.data || []) as Array<{ id: string; name: string }>}
      initialInteractions={
        interactionsRes.error ? [] : ((interactionsRes.data || []) as never[])
      }
      linkedLeads={
        linkedLeadsRes.error ? [] : ((linkedLeadsRes.data || []) as never[])
      }
      paidTotal={paidTotal}
      segments={
        segCatalogRes.error
          ? []
          : (segCatalogRes.data || [])
              .map((r) => (r.name as string).trim())
              .filter(Boolean)
      }
    />
  );
}
