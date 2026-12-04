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

  const { data: segRows } = await supabase
    .from('clients')
    .select('segment')
    .eq('org_id', org.id)
    .not('segment', 'is', null);

  const availableSegments = Array.from(
    new Set(
      (segRows || [])
        .map((r) => (r.segment as string | null)?.trim())
        .filter((s): s is string => Boolean(s))
    )
  ).sort((a, b) => a.localeCompare(b, 'uk'));

  return (
    <ReportsClient
      org={org}
      canViewCost={canViewCost}
      availableSegments={availableSegments}
    />
  );
}
