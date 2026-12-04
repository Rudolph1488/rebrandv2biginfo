import { notFound, redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import InvoicePrintClient from './InvoicePrintClient';

export const dynamic = 'force-dynamic';

export default async function OrderInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string; orderId: string }>;
  searchParams: Promise<{ action?: string }>;
}) {
  const { orgSlug, orderId } = await params;
  const { action } = await searchParams;
  const { org, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (!isAdmin && !permissions.orders) {
    redirect(`/w/${org.slug}`);
  }

  const supabase = await createClient();

  const [orderRes, itemsRes, txRes] = await Promise.all([
    supabase
      .from('orders')
      .select(
        'id, order_number, total_amount, delivery_city, notes, created_at, client:clients(contact_person, company_name, edrpou, phone, email)'
      )
      .eq('org_id', org.id)
      .eq('id', orderId)
      .single(),
    supabase
      .from('order_items')
      .select('id, name, qty, unit_price, attributes')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true }),
    supabase
      .from('cashflow_transactions')
      .select('amount')
      .eq('org_id', org.id)
      .eq('order_id', orderId)
      .eq('type', 'income'),
  ]);

  if (orderRes.error || !orderRes.data) {
    notFound();
  }

  const paidAmount = (txRes.data || []).reduce(
    (sum, t) => sum + Number(t.amount || 0),
    0
  );

  const rawClient = Array.isArray(orderRes.data.client)
    ? orderRes.data.client[0]
    : orderRes.data.client;

  return (
    <InvoicePrintClient
      org={org}
      order={{
        id: orderRes.data.id,
        order_number: orderRes.data.order_number,
        total_amount: Number(orderRes.data.total_amount || 0),
        delivery_city: orderRes.data.delivery_city,
        notes: orderRes.data.notes,
        created_at: orderRes.data.created_at,
        client: rawClient || null,
      }}
      items={(itemsRes.data || []).map((it) => ({
        id: it.id,
        name: it.name,
        qty: Number(it.qty || 1),
        unit_price: Number(it.unit_price || 0),
        attributes: (it.attributes as Record<string, string> | null) || null,
      }))}
      paidAmount={paidAmount}
      initialAction={
        action === 'download' || action === 'print' ? action : undefined
      }
    />
  );
}
