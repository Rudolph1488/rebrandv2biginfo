import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import {
  TrendingUp,
  ShoppingBag,
  Users,
  AlertTriangle,
  ArrowUpRight,
  Wallet,
  Package,
  Warehouse,
  Factory,
  PackageCheck,
  CalendarDays,
  Plus,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function WorkspaceDashboardPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { membership, org, isAdmin, permissions } =
    await requireOrgAccess(orgSlug);

  if (
    membership.role === 'producer' ||
    (!isAdmin &&
      !permissions.orders &&
      !permissions.cashflow &&
      Boolean(permissions.production))
  ) {
    redirect(`/w/${org.slug}/production`);
  }

  const supabase = await createClient();

  const canViewCost = isAdmin || permissions.view_cost_price;
  const currencySymbol =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const [ordersRes, clientsRes, statusesRes, stockRes] = await Promise.all([
    supabase
      .from('orders')
      .select(
        'id, order_number, status_id, total_amount, total_cost, source_name, production_status, created_at, client:clients(contact_person)'
      )
      .eq('org_id', org.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('clients')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', org.id),
    supabase
      .from('order_statuses')
      .select('id, name, color, is_final, position')
      .eq('org_id', org.id)
      .order('position', { ascending: true }),
    supabase
      .from('warehouse_stock')
      .select('id, quantity, min_quantity, product:products(name)')
      .eq('org_id', org.id),
  ]);

  const orders = ordersRes.data || [];
  const statuses = statusesRes.data || [];
  const stockRows = stockRes.data || [];

  const totalRevenue = orders.reduce(
    (sum, o) => sum + Number(o.total_amount || 0),
    0
  );
  const totalMargin = orders.reduce(
    (sum, o) =>
      sum + (Number(o.total_amount || 0) - Number(o.total_cost || 0)),
    0
  );
  const marginPct =
    totalRevenue > 0 ? Math.round((totalMargin / totalRevenue) * 100) : 0;

  const lowStockItems = stockRows.filter(
    (s) =>
      Number(s.quantity) <= Number(s.min_quantity) && Number(s.min_quantity) > 0
  );
  const readyForPackingCount = orders.filter(
    (o) => o.production_status === 'done'
  ).length;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Neo-Bento Row 1: Executive Dark Hero + 2x2 Action/KPI Tiles */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Executive Dark Obsidian Bento Hero */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-800/80 bg-[#0e1118] p-6 text-white shadow-[0_20px_50px_rgba(15,23,42,0.18)] dark:border-white/10 dark:bg-[#0f131d] sm:p-7 lg:col-span-7">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-25 blur-3xl"
            style={{ backgroundColor: org.primary_color }}
          />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-indigo-500/15 blur-3xl" />

          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                Командний центр
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {org.name}
              </h1>
            </div>

            {(isAdmin || permissions.orders) && (
              <Link
                href={`/w/${org.slug}/orders?new=1`}
                className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0"
                style={{
                  backgroundColor: org.primary_color,
                  boxShadow: `0 10px 24px -6px ${org.primary_color}88`,
                }}
              >
                <Plus className="h-4 w-4" />
                Нове замовлення
              </Link>
            )}
          </div>

          <div className="relative mt-7 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                Виручка (ост. 100 замовл.)
              </p>
              <p className="mt-1.5 font-mono text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {totalRevenue.toLocaleString('uk-UA', {
                  maximumFractionDigits: 0,
                })}{' '}
                <span className="text-xl font-bold text-slate-400">
                  {currencySymbol}
                </span>
              </p>
            </div>

            {canViewCost && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Чиста маржа
                </p>
                <div className="mt-1.5 flex items-baseline gap-2.5">
                  <p className="font-mono text-3xl font-extrabold tracking-tight text-emerald-400 sm:text-4xl">
                    +
                    {totalMargin.toLocaleString('uk-UA', {
                      maximumFractionDigits: 0,
                    })}{' '}
                    <span className="text-xl font-bold text-emerald-500/80">
                      {currencySymbol}
                    </span>
                  </p>
                  <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
                    {marginPct}%
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2x2 Tactile Bento Tiles */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-5">
          <Link
            href={`/w/${org.slug}/orders`}
            className="group flex flex-col justify-between rounded-3xl border border-white/80 bg-white/85 p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d1017]/90"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-700 dark:text-slate-600 dark:group-hover:text-white" />
            </div>
            <div className="mt-4">
              <p className="font-mono text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {orders.length}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Замовлень в роботі
              </p>
            </div>
          </Link>

          <Link
            href={`/w/${org.slug}/clients`}
            className="group flex flex-col justify-between rounded-3xl border border-white/80 bg-white/85 p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d1017]/90"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                <Users className="h-4 w-4" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-700 dark:text-slate-600 dark:group-hover:text-white" />
            </div>
            <div className="mt-4">
              <p className="font-mono text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {clientsRes.count ?? 0}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Клієнтів у базі
              </p>
            </div>
          </Link>

          <Link
            href={`/w/${org.slug}/packing`}
            className="group flex flex-col justify-between rounded-3xl border border-white/80 bg-white/85 p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d1017]/90"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <PackageCheck className="h-4 w-4" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-700 dark:text-slate-600 dark:group-hover:text-white" />
            </div>
            <div className="mt-4">
              <p className="font-mono text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {readyForPackingCount}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Вироблено / Пакування
              </p>
            </div>
          </Link>

          <Link
            href={`/w/${org.slug}/warehouses`}
            className="group flex flex-col justify-between rounded-3xl border border-white/80 bg-white/85 p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d1017]/90"
          >
            <div className="flex items-center justify-between">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-2xl ${
                  lowStockItems.length > 0
                    ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
                    : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-700 dark:text-slate-600 dark:group-hover:text-white" />
            </div>
            <div className="mt-4">
              <p className="font-mono text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {lowStockItems.length}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {lowStockItems.length > 0 ? 'Дефіцит на складі' : 'Залишки в нормі'}
              </p>
            </div>
          </Link>
        </div>
      </div>

      {/* Quick Launch Strip */}
      <div className="flex flex-wrap gap-2">
        {(isAdmin || permissions.production) && (
          <Link
            href={`/w/${org.slug}/production`}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white dark:border-white/10 dark:bg-[#0d1017]/80 dark:text-slate-200"
          >
            <Factory className="h-3.5 w-3.5 text-amber-500" /> Виробництво
          </Link>
        )}
        {(isAdmin || permissions.calendar || permissions.orders) && (
          <Link
            href={`/w/${org.slug}/calendar`}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white dark:border-white/10 dark:bg-[#0d1017]/80 dark:text-slate-200"
          >
            <CalendarDays className="h-3.5 w-3.5 text-indigo-500" /> Календар
          </Link>
        )}
        {(isAdmin || permissions.products) && (
          <Link
            href={`/w/${org.slug}/products`}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white dark:border-white/10 dark:bg-[#0d1017]/80 dark:text-slate-200"
          >
            <Package className="h-3.5 w-3.5 text-sky-500" /> Номенклатура
          </Link>
        )}
        {(isAdmin || permissions.cashflow) && (
          <Link
            href={`/w/${org.slug}/cashflow`}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white dark:border-white/10 dark:bg-[#0d1017]/80 dark:text-slate-200"
          >
            <Wallet className="h-3.5 w-3.5 text-emerald-500" /> Каса
          </Link>
        )}
        {(isAdmin || permissions.warehouses) && (
          <Link
            href={`/w/${org.slug}/warehouses`}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white dark:border-white/10 dark:bg-[#0d1017]/80 dark:text-slate-200"
          >
            <Warehouse className="h-3.5 w-3.5 text-violet-500" /> Склади
          </Link>
        )}
      </div>

      {/* Neo-Bento Row 2: Funnel + Clickable Recent Orders */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-3xl border border-white/80 bg-white/85 p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0d1017]/90 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Воронка замовлень
            </h2>
            <Link
              href={`/w/${org.slug}/orders`}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200"
            >
              Канбан <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {statuses.length === 0 ? (
            <p className="text-xs text-slate-400">Етапи ще не налаштовані.</p>
          ) : (
            <div className="space-y-3.5">
              {statuses.map((st) => {
                const count = orders.filter((o) => o.status_id === st.id).length;
                const pct =
                  orders.length > 0
                    ? Math.round((count / orders.length) * 100)
                    : 0;
                return (
                  <div key={st.id}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: st.color }}
                        />
                        {st.name}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {count}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: st.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-white/80 bg-white/85 p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0d1017]/90 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Останні замовлення
            </h2>
            <Link
              href={`/w/${org.slug}/orders`}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200"
            >
              Усі <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center dark:border-white/10">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Поки немає замовлень
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Створіть перше замовлення — воно одразу з&apos;явиться тут.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {orders.slice(0, 7).map((ord) => {
                const st = statuses.find((s) => s.id === ord.status_id);
                const clientObj = Array.isArray(ord.client)
                  ? ord.client[0]
                  : ord.client;
                return (
                  <Link
                    key={ord.id}
                    href={`/w/${org.slug}/orders/${ord.id}`}
                    className="flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm transition hover:bg-slate-100/80 dark:hover:bg-white/[0.05]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                        #{ord.order_number}
                      </span>
                      <span className="truncate font-semibold text-slate-900 dark:text-white">
                        {clientObj?.contact_person || 'Без клієнта'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      {st && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${st.color}20`,
                            color: st.color,
                          }}
                        >
                          {st.name}
                        </span>
                      )}
                      <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {Number(ord.total_amount).toFixed(0)} {currencySymbol}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
