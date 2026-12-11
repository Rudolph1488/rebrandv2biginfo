import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import Mug3DClient from './Mug3DClient';

export default async function Mug3DPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { org, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (!isAdmin && !permissions.orders) {
    redirect(`/w/${org.slug}`);
  }

  return <Mug3DClient org={org} />;
}
