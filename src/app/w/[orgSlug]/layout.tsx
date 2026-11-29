import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import WorkspaceSidebar from '@/components/WorkspaceSidebar';
import ThemeToggle from '@/components/ThemeToggle';
import { NotificationPrompt } from '@/components/NotificationPrompt';
import { InstallAppBanner } from '@/components/InstallAppBanner';
import { CommandPalette } from '@/components/CommandPalette';
import { Plus, Sparkles } from 'lucide-react';

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { org, membership, permissions, memberships, profile, user, isAdmin } =
    await requireOrgAccess(orgSlug);

  if (!org.onboarding_completed && isAdmin) {
    redirect(`/onboarding/${org.slug}`);
  }

  return (
    <div className="bg-dot-grid flex min-h-screen flex-col bg-[#f4f5f8] dark:bg-[#07080d] lg:flex-row">
      <WorkspaceSidebar
        org={org}
        role={membership.role}
        permissions={permissions}
        memberships={memberships}
        isSuperAdmin={Boolean(profile?.is_super_admin)}
        userEmail={user.email || ''}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop Floating Glass Top Header */}
        <header className="sticky top-3 z-30 mx-6 mt-3 hidden h-14 items-center justify-between rounded-2xl border border-white/70 bg-white/75 px-5 shadow-[0_4px_24px_rgba(15,23,42,0.04)] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#0d1017]/75 dark:shadow-[0_8px_32px_rgba(0,0,0,0.35)] lg:flex">
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/70 bg-white/90 px-3 py-1 font-bold text-slate-800 shadow-2xs dark:border-white/10 dark:bg-white/10 dark:text-slate-100">
              <span
                className="flex h-4 w-4 items-center justify-center rounded-full"
                style={{ backgroundColor: `${org.primary_color}20` }}
              >
                <Sparkles
                  className="h-2.5 w-2.5"
                  style={{ color: org.primary_color }}
                />
              </span>
              {org.name}
            </span>
            <span className="text-slate-300 dark:text-white/15">/</span>
            <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider text-slate-400 dark:text-slate-500">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
              CENTRUM OS
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <CommandPalette
              orgSlug={org.slug}
              primaryColor={org.primary_color}
              isAdmin={isAdmin}
              canOrders={permissions.orders}
              canProduction={Boolean(permissions.production)}
              canClients={permissions.clients}
              canProducts={permissions.products}
              canWarehouses={Boolean(permissions.warehouses)}
              canCashflow={permissions.cashflow}
              canSettings={permissions.settings}
              isProducer={membership.role === 'producer'}
            />
            <ThemeToggle />
            {(isAdmin || permissions.orders) && (
              <Link
                href={`/w/${org.slug}/orders?new=1`}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0"
                style={{
                  backgroundColor: org.primary_color,
                  boxShadow: `0 6px 20px -4px ${org.primary_color}66`,
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Нове замовлення
              </Link>
            )}
          </div>
        </header>

        <InstallAppBanner />
        <NotificationPrompt orgId={org.id} />

        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-6 lg:pb-8">
          {children}
        </main>
      </div>
    </div>
  );
}
