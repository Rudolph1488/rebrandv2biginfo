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

  const [campaignsRes, leadsRes, membersRes] = await Promise.all([
    supabase
      .from('call_campaigns')
      .select('id, org_id, name, script, kp_template, source_type, deadline, created_at')
      .eq('org_id', org.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('call_leads')
      .select('*')
      .eq('org_id', org.id)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('organization_members')
      .select('user_id, role, permissions, profile:profiles(id, full_name, email)')
      .eq('org_id', org.id),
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

  return (
    <CommunicationsClient
      org={org}
      currentUserId={user.id}
      isAdmin={isAdmin}
      initialCampaigns={(campaignsRes.data || []) as CallCampaignRow[]}
      initialLeads={(leadsRes.data || []) as CallLeadRow[]}
      teamMembers={teamMembers}
      migrationMissing={migrationMissing}
    />
  );
}
