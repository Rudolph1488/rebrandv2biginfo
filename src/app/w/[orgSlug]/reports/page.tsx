import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import ReportsClient from './ReportsClient';

export const dynamic = 'force-dynamic';

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { org, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (!isAdmin && !permissions.cashflow && !permissions.orders) {
    redirect(`/w/${org.slug}`);
  }

  const canViewCost = isAdmin || permissions.view_cost_price;
  const supabase = await createClient();

  const [
    ordersRes,
    statusesRes,
    itemsRes,
    cashflowRes,
    clientsRes,
    productsRes,
    campaignsRes,
    leadsRes,
    membersRes,
  ] = await Promise.all([
    supabase
      .from('orders')
      .select(
        'id, order_number, status_id, client_id, source_name, total_amount, total_cost, production_status, production_started_at, production_finished_at, deadline, created_at'
      )
      .eq('org_id', org.id)
      .order('created_at', { ascending: false })
      .limit(5000),
    supabase
      .from('order_statuses')
      .select('id, name, slug, color, position, is_final')
      .eq('org_id', org.id)
      .order('position', { ascending: true }),
    supabase
      .from('order_items')
      .select(
        'id, order_id, product_id, name, qty, unit_price, unit_cost, branding_method'
      )
      .eq('org_id', org.id)
      .limit(10000),
    supabase
      .from('cashflow_transactions')
      .select('id, type, amount, category, order_id, comment, occurred_at, created_at')
      .eq('org_id', org.id)
      .order('occurred_at', { ascending: false })
      .limit(5000),
    supabase
      .from('clients')
      .select('id, contact_person, company_name, segment, created_at')
      .eq('org_id', org.id)
      .limit(5000),
    supabase
      .from('products')
      .select('id, name, category, sale_price, cost_price')
      .eq('org_id', org.id)
      .limit(2000),
    supabase
      .from('call_campaigns')
      .select('id, name, category, created_at')
      .eq('org_id', org.id),
    supabase
      .from('call_leads')
      .select(
        'id, campaign_id, category, status, assigned_to, last_called_by, last_called_at, converted_client_id, created_at'
      )
      .eq('org_id', org.id)
      .limit(5000),
    supabase
      .from('organization_members')
      .select('user_id, role, profile:profiles(id, full_name, email)')
      .eq('org_id', org.id),
  ]);

  const members = (membersRes.data || []).map((m) => {
    const p = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    return {
      userId: m.user_id as string,
      name: (p?.full_name || p?.email || 'Співробітник') as string,
      role: m.role as string,
    };
  });

  return (
    <ReportsClient
      org={org}
      canViewCost={canViewCost}
      orders={(ordersRes.data || []) as never[]}
      statuses={(statusesRes.data || []) as never[]}
      orderItems={(itemsRes.data || []) as never[]}
      transactions={(cashflowRes.data || []) as never[]}
      clients={(clientsRes.data || []) as never[]}
      products={(productsRes.data || []) as never[]}
      campaigns={(campaignsRes.data || []) as never[]}
      leads={(leadsRes.data || []) as never[]}
      members={members}
    />
  );
}
