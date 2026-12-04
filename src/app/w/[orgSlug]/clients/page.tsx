import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import ClientsClient from './ClientsClient';
import type { ClientRecord } from '@/types/crm';

const PAGE_SIZE = 50;

export default async function ClientsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ q?: string; page?: string; segment?: string }>;
}) {
  const { orgSlug } = await params;
  const { q = '', page = '1', segment = '' } = await searchParams;
  const { org, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (!isAdmin && !permissions.clients) {
    redirect(`/w/${org.slug}`);
  }

  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const from = (currentPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const cleanQ = q.trim();
  const cleanSegment = segment.trim();

  const supabase = await createClient();
  let query = supabase
    .from('clients')
    .select(
      'id, org_id, contact_person, company_name, phone, email, np_city_name, np_warehouse_name, segment, client_type, edrpou, legal_address, iban, created_at',
      { count: 'exact' }
    )
    .eq('org_id', org.id);

  if (cleanQ) {
    query = query.or(
      `contact_person.ilike.%${cleanQ}%,phone.ilike.%${cleanQ}%,company_name.ilike.%${cleanQ}%,email.ilike.%${cleanQ}%,segment.ilike.%${cleanQ}%,edrpou.ilike.%${cleanQ}%`
    );
  }
  if (cleanSegment === '__empty__') {
    query = query.is('segment', null);
  } else if (cleanSegment) {
    query = query.eq('segment', cleanSegment);
  }

  const [{ data: clients, count }, { data: segCatalogRows }, { data: segRows }, campaignsRes] =
    await Promise.all([
      query.order('created_at', { ascending: false }).range(from, to),
      supabase
        .from('client_segments')
        .select('name')
        .eq('org_id', org.id)
        .order('position', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('clients')
        .select('segment')
        .eq('org_id', org.id)
        .not('segment', 'is', null),
      isAdmin
        ? supabase
            .from('call_campaigns')
            .select('id, name, category')
            .eq('org_id', org.id)
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);

  const segments = Array.from(
    new Set([
      ...(segCatalogRows || []).map((r) => (r.name as string).trim()).filter(Boolean),
      ...(segRows || [])
        .map((r) => (r.segment as string | null)?.trim())
        .filter((s): s is string => Boolean(s)),
    ])
  );

  return (
    <ClientsClient
      key={`${currentPage}-${cleanQ}-${cleanSegment}`}
      org={org}
      initialClients={(clients || []) as ClientRecord[]}
      totalCount={count ?? 0}
      currentPage={currentPage}
      pageSize={PAGE_SIZE}
      initialSearch={cleanQ}
      initialSegment={cleanSegment}
      segments={segments}
      campaigns={(campaignsRes.data || []) as Array<{ id: string; name: string; category?: string | null }>}
      canDelete={isAdmin}
    />
  );
}
