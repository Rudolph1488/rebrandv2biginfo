import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import CommunicationsClient, {
  type CallCampaignRow,
  type CallLeadRow,
  type TeamMemberOption,
} from './CommunicationsClient';

export const dynamic = 'force-dynamic';

export default async function CommunicationsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { user, org, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (!isAdmin && !permissions.communications) {
    redirect(`/w/${org.slug}`);
  }

  const supabase = await createClient();

  const [campaignsRes, leadsRes, membersRes, clientSegRes] = await Promise.all([
    supabase
      .from('call_campaigns')
      .select(
        'id, org_id, name, category, script, kp_template, source_type, deadline, assigned_user_ids, created_at'
      )
      .eq('org_id', org.id)
      .order('created_at', { ascending: false }),
    isAdmin
      ? supabase
        .from('call_leads')
        .select(
          'id, org_id, campaign_id, category, company_name, contact_person, phone, phone_normalized, address, city, website, google_place_id, rating, reviews_count, status, rejection_reason, notes, assigned_to, next_call_at, last_called_at, last_called_by, attempts_count, converted_client_id, created_at'
        )
        .eq('org_id', org.id)
        .order('created_at', { ascending: false })
        .limit(500)
      : supabase
        .from('call_leads')
        .select(
          'id, org_id, campaign_id, category, company_name, contact_person, phone, phone_normalized, address, city, website, google_place_id, rating, reviews_count, status, rejection_reason, notes, assigned_to, next_call_at, last_called_at, last_called_by, attempts_count, converted_client_id, created_at'
        )
        .eq('org_id', org.id)
        .eq('assigned_to', user.id)
        .order('created_at', { ascending: false })
        .limit(500),
    supabase
      .from('organization_members')
      .select('user_id, role, permissions, profile:profiles(id, full_name, email)')
      .eq('org_id', org.id),
    isAdmin
      ? supabase
        .from('client_segments')
        .select('name')
        .eq('org_id', org.id)
        .order('position', { ascending: true })
        .order('name', { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  const isMissingTableErr = (err: { code?: string; message?: string } | null) =>
    Boolean(
      err &&
      (err.code === '42P01' ||
        err.code === 'PGRST205' ||
        /does not exist|schema cache/i.test(err.message || ''))
    );

  const migrationMissing =
    isMissingTableErr(campaignsRes.error) || isMissingTableErr(leadsRes.error);

  const teamMembers: TeamMemberOption[] = (membersRes.data || []).map((m) => {
    const p = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    return {
      userId: m.user_id,
      name: p?.full_name || p?.email || 'Співробітник',
      role: m.role,
      canCommunications:
        m.role === 'owner' ||
        m.role === 'admin' ||
        Boolean((m.permissions as Record<string, unknown> | null)?.communications),
    };
  });

  const allCampaigns = (campaignsRes.data || []) as CallCampaignRow[];
  const allLeads = (leadsRes.data || []) as CallLeadRow[];

  const visibleCampaigns = isAdmin
    ? allCampaigns
    : allCampaigns.filter(
      (c) =>
        (Array.isArray(c.assigned_user_ids) &&
          c.assigned_user_ids.includes(user.id)) ||
        allLeads.some((l) => l.campaign_id === c.id)
    );

  const visibleCampaignIds = new Set(visibleCampaigns.map((c) => c.id));
  const visibleLeads = isAdmin
    ? allLeads
    : allLeads.filter((l) => visibleCampaignIds.has(l.campaign_id));

  const clientSegments = Array.from(
    new Set(
      (clientSegRes.data || [])
        .map((r) => (r.name as string | null)?.trim())
        .filter((s): s is string => Boolean(s))
    )
  );

  return (
    <CommunicationsClient
      org={org}
      currentUserId={user.id}
      isAdmin={isAdmin}
      initialCampaigns={visibleCampaigns}
      initialLeads={visibleLeads}
      teamMembers={teamMembers}
      clientSegments={clientSegments}
      migrationMissing={migrationMissing}
    />
  );
}
