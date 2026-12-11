'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { Organization, OrgPermissions, OrgRole } from '@/types/crm';
import type { MembershipWithOrg } from '@/lib/auth';
import ThemeToggle from './ThemeToggle';
import {
  MobileDockCustomizerModal,
  type DockNavItem,
} from './MobileDockCustomizerModal';
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Package,
  PackagePlus,
  Warehouse,
  Wallet,
  Settings,
  ChevronsUpDown,
  Shield,
  LogOut,
  Check,
  Grid,
  X,
  Plus,
  BookOpen,
  CalendarDays,
  Factory,
  PackageCheck,
  PhoneCall,
  Calculator,
  BarChart3,
  CheckSquare,
  SlidersHorizontal,
  Box,
} from 'lucide-react';

interface Props {
  org: Organization;
  role: OrgRole;
  permissions: OrgPermissions;
  memberships: MembershipWithOrg[];
  isSuperAdmin: boolean;
  userEmail: string;
}

export default function WorkspaceSidebar({
  org,
  role,
  permissions,
  memberships,
  isSuperAdmin,
  userEmail,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dockCustomizerOpen, setDockCustomizerOpen] = useState(false);

  const dockStorageKey = `centrum_mobile_dock_${org.id}`;
  const rawDockKeys = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener('storage', onStoreChange);
      window.addEventListener('centrum-dock-change', onStoreChange);
      return () => {
        window.removeEventListener('storage', onStoreChange);
        window.removeEventListener('centrum-dock-change', onStoreChange);
      };
    },
    () => window.localStorage.getItem(dockStorageKey),
    () => null
  );

  let customDockKeys: string[] | null = null;
  if (rawDockKeys) {
    try {
      const parsed = JSON.parse(rawDockKeys);
      if (Array.isArray(parsed)) {
        customDockKeys = parsed
          .filter((k): k is string => typeof k === 'string')
          .slice(0, 4);
      }
    } catch {
      customDockKeys = null;
    }
  }

  const isAdmin = role === 'owner' || role === 'admin' || isSuperAdmin;
  const isProducerOnly =
    role === 'producer' ||
    (!isAdmin &&
      !permissions.orders &&
      !permissions.cashflow &&
      Boolean(permissions.production));
  const base = `/w/${org.slug}`;

  const sections = [
    {
      title: 'Операційка',
      items: [
        {
          key: 'overview',
          label: 'Огляд',
          href: base,
          icon: LayoutDashboard,
          visible: !isProducerOnly,
        },
        {
          key: 'orders',
          label: 'Замовлення',
          href: `${base}/orders`,
          icon: ShoppingCart,
          visible: isAdmin || permissions.orders,
        },
        {
          key: 'calculator',
          label: 'Калькулятор',
          href: `${base}/calculator`,
          icon: Calculator,
          visible: isAdmin || permissions.orders,
        },
        {
          key: 'mug-3d',
          label: '3D-конструктор',
          href: `${base}/mug-3d`,
          icon: Box,
          visible: isAdmin || permissions.orders,
        },
        {
          key: 'calendar',
          label: 'Календар',
          href: `${base}/calendar`,
          icon: CalendarDays,
          visible:
            isAdmin ||
            permissions.orders ||
            Boolean(permissions.calendar) ||
            role === 'producer',
        },
        {
          key: 'tasks',
          label: 'Задачі',
          href: `${base}/tasks`,
          icon: CheckSquare,
          visible:
            isAdmin ||
            permissions.orders ||
            permissions.clients ||
            Boolean(permissions.communications),
        },
        {
          key: 'production',
          label: 'Виробництво',
          href: `${base}/production`,
          icon: Factory,
          visible:
            isAdmin ||
            Boolean(permissions.production) ||
            role === 'producer',
        },
        {
          key: 'packing',
          label: 'Пакування',
          href: `${base}/packing`,
          icon: PackageCheck,
          visible:
            isAdmin ||
            permissions.orders ||
            Boolean(permissions.production) ||
            role === 'producer',
        },
        {
          key: 'communications',
          label: 'Комунікації',
          href: `${base}/communications`,
          icon: PhoneCall,
          visible: isAdmin || Boolean(permissions.communications),
        },
        {
          key: 'clients',
          label: 'Клієнти',
          href: `${base}/clients`,
          icon: Users,
          visible: isAdmin || permissions.clients,
        },
      ],
    },
    {
      title: 'Склад і Фінанси',
      items: [
        {
          key: 'products',
          label: 'Номенклатура',
          href: `${base}/products`,
          icon: Package,
          visible: isAdmin || permissions.products,
        },
        {
          key: 'warehouses',
          label: 'Склади',
          href: `${base}/warehouses`,
          icon: Warehouse,
          visible: isAdmin || Boolean(permissions.warehouses),
        },
        {
          key: 'supplies',
          label: 'Постачання',
          href: `${base}/supplies`,
          icon: PackagePlus,
          visible: isAdmin || Boolean(permissions.warehouses),
        },
        {
          key: 'cashflow',
          label: 'Каса',
          href: `${base}/cashflow`,
          icon: Wallet,
          visible: isAdmin || permissions.cashflow,
        },
        {
          key: 'reports',
          label: 'Звіти',
          href: `${base}/reports`,
          icon: BarChart3,
          visible: isAdmin || permissions.cashflow || permissions.orders,
        },
      ],
    },
    {
      title: 'Система',
      items: [
        {
          key: 'settings',
          label: 'Налаштування',
          href: `${base}/settings`,
          icon: Settings,
          visible: isAdmin || permissions.settings,
        },
        {
          key: 'wiki',
          label: 'Документація (Wiki)',
          href: '/wiki',
          icon: BookOpen,
          visible: true,
        },
      ],
    },
  ];

  const availableDockItems: DockNavItem[] = sections
    .flatMap((s) => s.items)
    .filter((i) => i.visible)
    .map(({ key, label, href, icon }) => ({ key, label, href, icon }));

  const defaultDockKeys = isProducerOnly
    ? ['production', 'calendar']
    : ['overview', 'orders', 'clients', 'warehouses'];

  const effectiveDockKeys = customDockKeys ?? defaultDockKeys;
  const dockItemMap = new Map(availableDockItems.map((i) => [i.key, i]));

  // Primary tabs for mobile bottom bar
  const mobileTabs = effectiveDockKeys
    .map((k) => dockItemMap.get(k))
    .filter((i): i is DockNavItem => Boolean(i))
    .slice(0, 4);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const sidebarContent = (
    <div className="ios-glass flex h-full flex-col rounded-none lg:rounded-[28px]">
      {/* Workspace Switcher */}
      <div className="relative border-b border-slate-900/[0.06] p-3 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => setSwitcherOpen(!switcherOpen)}
          className="flex w-full items-center justify-between gap-2 rounded-2xl p-2 text-left transition hover:bg-white/60 dark:hover:bg-white/[0.08]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-xs font-extrabold text-white shadow-md"
              style={{
                backgroundColor: org.logo_url ? 'transparent' : org.primary_color,
              }}
            >
              {org.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={org.logo_url}
                  alt={org.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                org.name.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                {org.name}
              </p>
              <p className="truncate text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                {role}
              </p>
            </div>
          </div>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>

        <div
          className={`grid transition-all duration-200 ease-out ${switcherOpen
            ? 'mt-2 grid-rows-[1fr] opacity-100'
            : 'pointer-events-none grid-rows-[0fr] opacity-0'
            }`}
        >
          <div className="overflow-hidden">
            <div className="rounded-2xl border border-white/75 bg-white/50 p-1.5 dark:border-white/10 dark:bg-white/[0.05]">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ваші компанії
              </p>
              <div className="max-h-52 overflow-y-auto">
                {memberships.map((m) => (
                  <Link
                    key={m.id}
                    href={`/w/${m.organization.slug}`}
                    onClick={() => {
                      setSwitcherOpen(false);
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 transition hover:bg-white/70 dark:text-slate-200 dark:hover:bg-white/[0.08]"
                  >
                    <span className="truncate">{m.organization.name}</span>
                    {m.org_id === org.id && (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    )}
                  </Link>
                ))}
              </div>
              {isSuperAdmin && (
                <Link
                  href="/superadmin"
                  onClick={() => {
                    setSwitcherOpen(false);
                    setMobileMenuOpen(false);
                  }}
                  className="mt-1 flex items-center gap-1.5 border-t border-slate-900/[0.06] px-2.5 pt-2 pb-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:border-white/10 dark:text-indigo-400"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Панель Суперадміна
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        {sections.map((section) => {
          const visibleItems = section.items.filter((i) => i.visible);
          if (visibleItems.length === 0) return null;

          return (
            <div key={section.title}>
              <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-500/80 dark:text-slate-400/70">
                {section.title}
              </p>
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === base
                      ? pathname === base
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`group relative flex items-center gap-2.5 rounded-2xl px-2.5 py-2 text-[13px] transition-all duration-200 ${active
                        ? 'bg-white/85 font-bold text-slate-950 shadow-[0_2px_12px_rgba(15,23,42,0.06)] ring-1 ring-white dark:bg-white/[0.14] dark:text-white dark:ring-white/15'
                        : 'font-medium text-slate-600 hover:bg-white/50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                        }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${active
                          ? 'text-white'
                          : 'bg-white/60 text-slate-500 group-hover:bg-white group-hover:text-slate-900 dark:bg-white/[0.06] dark:text-slate-400 dark:group-hover:bg-white/15 dark:group-hover:text-white'
                          }`}
                        style={
                          active
                            ? {
                              backgroundColor: org.primary_color,
                              boxShadow: `0 4px 14px -2px ${org.primary_color}88`,
                            }
                            : undefined
                        }
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-900/[0.06] p-3 dark:border-white/[0.08]">
        <div className="mb-2 flex items-center gap-2.5 rounded-2xl bg-white/55 px-2.5 py-2 dark:bg-white/[0.05]">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
            style={{ backgroundColor: org.primary_color }}
          >
            {userEmail.slice(0, 1).toUpperCase()}
          </div>
          <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-300">
            {userEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setDockCustomizerOpen(true);
          }}
          className="mb-1 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50/80 dark:text-indigo-400 dark:hover:bg-indigo-500/10 lg:hidden"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Налаштувати швидке меню
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Вийти з акаунта
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Sticky Glass Top Header */}
      <header className="ios-glass sticky top-0 z-40 border-x-0 border-t-0 px-4 pt-[env(safe-area-inset-top)] print:hidden lg:hidden">
        <div className="flex h-16 items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex min-w-0 items-center gap-3"
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xs font-bold text-white shadow-xs"
              style={{
                backgroundColor: org.logo_url ? 'transparent' : org.primary_color,
              }}
            >
              {org.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={org.logo_url}
                  alt={org.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                org.name.slice(0, 1).toUpperCase()
              )}
            </div>
            <span className="max-w-[160px] truncate text-sm font-bold text-slate-900 dark:text-white">
              {org.name}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {(isAdmin || permissions.orders) && (
              <Link
                href={`${base}/orders?new=1`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white shadow-xs"
                style={{ backgroundColor: org.primary_color }}
              >
                <Plus className="h-3.5 w-3.5" />
                Замовлення
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Desktop Floating Sidebar Rail */}
      <aside className="hidden w-64 shrink-0 p-3 pr-0 print:hidden lg:block">
        <div className="sticky top-3 h-[calc(100vh-1.5rem)]">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Full Slide-Over Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex bg-slate-950/75 backdrop-blur-md lg:hidden">
          <div className="relative h-full w-72">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Закрити меню"
              className="absolute right-3 top-[max(0.85rem,env(safe-area-inset-top))] z-20 rounded-xl bg-slate-900/[0.06] p-2 text-slate-500 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
          <div
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Mobile Native-Style Floating Bento Dock */}
      <nav className="fixed inset-x-3 bottom-2.5 z-40 rounded-2xl border border-white/80 bg-white/85 px-1.5 pb-[env(safe-area-inset-bottom)] shadow-[0_12px_36px_rgba(15,23,42,0.12)] backdrop-blur-2xl print:hidden dark:border-white/10 dark:bg-[#0e121b]/90 dark:shadow-[0_12px_36px_rgba(0,0,0,0.6)] lg:hidden">
        <div className="flex h-16 items-center justify-around">
          {mobileTabs.map((t) => {
            const Icon = t.icon;
            const active =
              t.href === base ? pathname === base : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`flex flex-1 flex-col items-center justify-center gap-1 py-1 text-[10px] font-semibold transition ${active
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-400 dark:text-slate-500'
                  }`}
              >
                <div
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${active ? 'bg-slate-900/10 dark:bg-white/15' : ''
                    }`}
                >
                  <Icon
                    className="h-4 w-4"
                    style={active ? { color: org.primary_color } : undefined}
                  />
                </div>
                <span className="truncate">{t.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-1 flex-col items-center justify-center gap-1 py-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500"
          >
            <div className="flex h-7 w-11 items-center justify-center rounded-full">
              <Grid className="h-4 w-4" />
            </div>
            <span>Меню</span>
          </button>
        </div>
      </nav>

      {dockCustomizerOpen && (
        <MobileDockCustomizerModal
          onClose={() => setDockCustomizerOpen(false)}
          availableItems={availableDockItems}
          selectedKeys={mobileTabs.map((t) => t.key)}
          primaryColor={org.primary_color}
          onSave={(keys) => {
            try {
              window.localStorage.setItem(dockStorageKey, JSON.stringify(keys));
              window.dispatchEvent(new Event('centrum-dock-change'));
            } catch {
              // ignore storage errors
            }
          }}
          onReset={() => {
            try {
              window.localStorage.removeItem(dockStorageKey);
              window.dispatchEvent(new Event('centrum-dock-change'));
            } catch {
              // ignore storage errors
            }
          }}
        />
      )}
    </>
  );
}
