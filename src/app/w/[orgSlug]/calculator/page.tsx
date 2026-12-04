import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import CalculatorClient from './CalculatorClient';
import type { PrintOptionRecord, PrintZoneRecord, ProductRecord } from '@/types/crm';

export const dynamic = 'force-dynamic';

export default async function CalculatorPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { org, membership, isAdmin, permissions } =
    await requireOrgAccess(orgSlug);

  if (
    membership.role === 'producer' ||
    (!isAdmin && !permissions.orders && Boolean(permissions.production))
  ) {
    redirect(`/w/${org.slug}/production`);
  }

  const canViewCost = isAdmin || permissions.view_cost_price;
  const supabase = await createClient();

  const prodCols = [
    'id',
    'name',
    'category',
    'sale_price',
    ...(canViewCost ? ['cost_price'] : []),
    'unit',
  ].join(', ');

  const [productsRes, printOptsRes, printZonesRes] = await Promise.all([
    supabase
      .from('products')
      .select(prodCols)
      .eq('org_id', org.id)
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabase
      .from('print_options')
      .select('*')
      .eq('org_id', org.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('print_zones')
      .select('*')
      .eq('org_id', org.id)
      .order('position', { ascending: true }),
  ]);

  return (
    <CalculatorClient
      org={org}
      canViewCost={canViewCost}
      products={(productsRes.data || []) as unknown as ProductRecord[]}
      printOptions={(printOptsRes.data || []) as PrintOptionRecord[]}
      printZones={(printZonesRes.data || []) as PrintZoneRecord[]}
    />
  );
}
