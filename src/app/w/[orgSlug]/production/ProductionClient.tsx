'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { extractMockupUrls } from '@/lib/mockups';
import type { OrderStatus, Organization } from '@/types/crm';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Factory,
  FileImage,
  Loader2,
  Package,
  Pause,
  Play,
  RotateCcw,
  Search,
  Timer,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';

export interface ProductionOrderRow {
  id: string;
  order_number: number;
  status_id: string | null;
  deadline: string | null;
  notes: string | null;
  ttn: string | null;
  delivery_city: string | null;
  production_status: 'pending' | 'in_progress' | 'done';
  production_accepted_by: string | null;
  production_accepted_at: string | null;
  production_completed_at: string | null;
  production_elapsed_seconds?: number;
  production_timer_started_at?: string | null;
  production_arrived_at?: string | null;
  created_at: string;
  order_items: Array<{
    id: string;
    name: string;
    qty: number;
    attributes?: Record<string, string> | null;
  }>;
}

function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatUaDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return y && m && d ? `${d}.${m}.${y}` : dateStr;
}

export default function ProductionClient({
  org,
  currentUserId,
  canOpenOrders,
  statuses,
  initialOrders,
  profileMap,
  migrationMissing = false,
}: {
  org: Organization;
  currentUserId: string;
  canOpenOrders: boolean;
  statuses: OrderStatus[];
  initialOrders: ProductionOrderRow[];
  profileMap: Record<string, string>;
  migrationMissing?: boolean;
}) {
  const router = useRouter();
  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [orders, setOrders] = useState<ProductionOrderRow[]>(initialOrders);
  const [filter, setFilter] = useState<'active' | 'pending' | 'in_progress' | 'done'>('active');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [failedPreviewUrls, setFailedPreviewUrls] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const hasRunningTimer = useMemo(
    () => orders.some((o) => Boolean(o.production_timer_started_at)),
    [orders]
  );

  useEffect(() => {
    if (!hasRunningTimer) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasRunningTimer]);

  const statusMap = useMemo(() => {
    const map = new Map<string, OrderStatus>();
    for (const s of statuses) map.set(s.id, s);
    return map;
  }, [statuses]);

  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let done = 0;
    for (const o of orders) {
      if (o.production_status === 'done') done++;
      else if (o.production_status === 'in_progress') inProgress++;
      else pending++;
    }
    return { pending, inProgress, done };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === 'active' && o.production_status === 'done') return false;
      if (filter === 'pending' && o.production_status !== 'pending') return false;
      if (filter === 'in_progress' && o.production_status !== 'in_progress')
        return false;
      if (filter === 'done' && o.production_status !== 'done') return false;

      if (!q) return true;
      const numMatch = String(o.order_number).includes(q.replace('#', ''));
      const notesMatch = (o.notes || '').toLowerCase().includes(q);
      const itemMatch = o.order_items.some((it) =>
        it.name.toLowerCase().includes(q)
      );
      return numMatch || notesMatch || itemMatch;
    });
  }, [orders, filter, search]);

  async function runProductionAction(
    orderId: string,
    action: 'start' | 'pause' | 'resume' | 'done' | 'reopen'
  ) {
    setUpdatingId(orderId);
    setErrorMsg(null);
    const now = new Date().toISOString();

    const res = await fetch('/api/production/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        orderId,
        action,
      }),
    });
    const data = await res.json();

    setUpdatingId(null);
    if (!res.ok) {
      setErrorMsg(data.error || 'Не вдалося оновити статус виробництва');
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status_id: data.statusId ?? o.status_id,
              production_status: data.productionStatus ?? o.production_status,
              production_elapsed_seconds:
                data.elapsedSeconds ?? o.production_elapsed_seconds,
              production_timer_started_at:
                data.timerStartedAt !== undefined
                  ? data.timerStartedAt
                  : o.production_timer_started_at,
              production_accepted_by:
                action === 'start' || action === 'reopen'
                  ? currentUserId
                  : o.production_accepted_by,
              production_accepted_at:
                action === 'start' || action === 'reopen'
                  ? now
                  : o.production_accepted_at,
              production_completed_at: action === 'done' ? now : null,
            }
          : o
      )
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            <Factory className="h-6 w-6 text-indigo-500" />
            Виробництво
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Заявки з підтверджених замовлень (етап «Підтверджено» і далі)
          </p>
        </div>

        <Link
          href={`/w/${org.slug}/calendar`}
          className="ios-glass inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 dark:text-slate-200"
        >
          <CalendarDays className="h-4 w-4 text-indigo-500" />
          Відкрити Календар
        </Link>
      </div>

      {migrationMissing && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-800 backdrop-blur-md dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Щоб модуль Виробництво запрацював, виконай SQL-міграцію{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-500/20">
            0006_production_and_producer_role.sql
          </code>{' '}
          у Supabase → SQL Editor.
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => setFilter('pending')}
          className="ios-glass flex items-center justify-between rounded-[24px] p-3 text-left transition hover:-translate-y-0.5 active:scale-[0.98] sm:p-4"
        >
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-[11px]">
              Очікують
            </p>
            <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-slate-900 dark:text-white sm:mt-1 sm:text-2xl">
              {counts.pending}
            </p>
          </div>
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 sm:flex">
            <Clock className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('in_progress')}
          className="ios-glass flex items-center justify-between rounded-[24px] p-3 text-left transition hover:-translate-y-0.5 active:scale-[0.98] sm:p-4"
        >
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-[11px]">
              В роботі
            </p>
            <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400 sm:mt-1 sm:text-2xl">
              {counts.inProgress}
            </p>
          </div>
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 sm:flex">
            <Play className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('done')}
          className="ios-glass flex items-center justify-between rounded-[24px] p-3 text-left transition hover:-translate-y-0.5 active:scale-[0.98] sm:p-4"
        >
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-[11px]">
              Вироблено
            </p>
            <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 sm:mt-1 sm:text-2xl">
              {counts.done}
            </p>
          </div>
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 sm:flex">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </button>
      </div>

      {/* Filters + Search */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="ios-glass no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl p-1">
          {[
            { id: 'active', label: `Активні (${counts.pending + counts.inProgress})` },
            { id: 'pending', label: `Очікують (${counts.pending})` },
            { id: 'in_progress', label: `В роботі (${counts.inProgress})` },
            { id: 'done', label: `Вироблено (${counts.done})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() =>
                setFilter(t.id as 'active' | 'pending' | 'in_progress' | 'done')
              }
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === t.id
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук за №, товаром, коментарем..."
            className="ios-glass w-full rounded-2xl py-2.5 pl-9 pr-8 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/25 dark:text-white"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 text-slate-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200/80 bg-red-50/90 px-4 py-2.5 text-sm text-red-700 backdrop-blur-md dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Production Tasks Queue */}
      {filteredOrders.length === 0 ? (
        <div className="ios-glass flex flex-col items-center justify-center rounded-[28px] py-16 text-center">
          <Package className="h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
            Немає заявок на виробництво у цьому фільтрі
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Щоб заявка з&apos;явилась тут, поставте замовленню дедлайн у Календарі або картці замовлення.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredOrders.map((o) => {
            const st = o.status_id ? statusMap.get(o.status_id) : null;
            const isOverdue =
              Boolean(o.deadline) &&
              o.production_status !== 'done' &&
              (o.deadline as string) < todayKey;
            const isToday = o.deadline === todayKey;
            const acceptedName = o.production_accepted_by
              ? profileMap[o.production_accepted_by] || 'Виробник'
              : null;

            const mockupCount = o.order_items.reduce(
              (sum, it) => sum + extractMockupUrls(it.attributes).length,
              0
            );

            return (
              <div
                key={o.id}
                onClick={() => setSelectedOrderId(o.id)}
                className={`ios-glass flex cursor-pointer flex-col justify-between rounded-[28px] p-5 transition hover:-translate-y-0.5 active:scale-[0.99] ${
                  isOverdue
                    ? 'ring-2 ring-red-400/60 dark:ring-red-500/40'
                    : isToday
                      ? 'ring-2 ring-amber-400/60 dark:ring-amber-500/40'
                      : ''
                }`}
              >
                <div>
                  {/* Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {canOpenOrders ? (
                        <Link
                          href={`/w/${org.slug}/orders/${o.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-mono text-base font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                        >
                          #{o.order_number}
                          <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                        </Link>
                      ) : (
                        <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                          #{o.order_number}
                        </span>
                      )}

                      {st && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                          style={{ backgroundColor: `${st.color}20` }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: st.color }}
                          />
                          {st.name}
                        </span>
                      )}

                      {mockupCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                          <FileImage className="h-3 w-3" />
                          {mockupCount} макет{mockupCount > 1 ? 'и' : ''}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                        <Clock className="h-3 w-3" />
                        {new Date(
                          o.production_arrived_at || o.created_at
                        ).toLocaleString('uk-UA', {
                          timeZone: 'Europe/Kyiv',
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                        isOverdue
                          ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'
                          : isToday
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      {!o.deadline
                        ? 'Без дедлайну'
                        : isToday
                          ? 'Сьогодні'
                          : isOverdue
                            ? `Прострочено (${formatUaDate(o.deadline)})`
                            : formatUaDate(o.deadline)}
                    </span>
                  </div>

                  {/* Order Items & Attributes (Size, Color, SKU) */}
                  <div className="mt-4 space-y-2">
                    {o.order_items.length === 0 ? (
                      <p className="text-xs text-slate-400">Позиції не вказано</p>
                    ) : (
                      o.order_items.map((item) => {
                        const itemMockups = extractMockupUrls(item.attributes);
                        const attrs = item.attributes
                          ? Object.entries(item.attributes).filter(
                              ([k, v]) =>
                                k !== 'Макет' &&
                                k !== 'Макети' &&
                                String(v).trim() !== ''
                            )
                          : [];
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/5 dark:bg-white/[0.03]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {item.name}
                              </span>
                              <span className="shrink-0 rounded-md bg-slate-200/70 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:bg-white/10 dark:text-white">
                                × {item.qty}
                              </span>
                            </div>
                            {(attrs.length > 0 || itemMockups.length > 0) && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                {attrs.map(([k, v]) => (
                                  <span
                                    key={k}
                                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium shadow-2xs ${
                                      k === 'Нанесення'
                                        ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200'
                                        : 'bg-white text-slate-600 dark:bg-[#131722] dark:text-slate-300'
                                    }`}
                                  >
                                    {k}:{' '}
                                    <strong className="text-slate-900 dark:text-white">
                                      {v}
                                    </strong>
                                  </span>
                                ))}
                                {itemMockups.map((url, mIdx) => (
                                  <a
                                    key={url}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                                  >
                                    📎 Макет{itemMockups.length > 1 ? ` #${mIdx + 1}` : ''}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {o.notes && (
                    <div className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-2 text-xs text-slate-700 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-slate-300">
                      <span className="font-semibold">Коментар:</span> {o.notes}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {o.production_status === 'pending' && (
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        Очікує прийняття
                      </span>
                    )}
                    {o.production_status === 'in_progress' && (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          o.production_timer_started_at
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        {o.production_timer_started_at
                          ? `В роботі (${acceptedName})`
                          : `На паузі (${acceptedName})`}
                      </span>
                    )}
                    {o.production_status === 'done' && (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Вироблено {acceptedName ? `(${acceptedName})` : ''}
                      </span>
                    )}

                    {(o.production_status !== 'pending' ||
                      (o.production_elapsed_seconds || 0) > 0) && (() => {
                      const baseSec = Number(o.production_elapsed_seconds) || 0;
                      const liveDelta = o.production_timer_started_at
                        ? Math.max(
                            0,
                            Math.floor(
                              (nowMs -
                                new Date(
                                  o.production_timer_started_at
                                ).getTime()) /
                                1000
                            )
                          )
                        : 0;
                      const totalSec = baseSec + liveDelta;
                      return (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                            o.production_timer_started_at
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                          }`}
                        >
                          <Timer className="h-3 w-3" />
                          {formatDuration(totalSec)}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOrderId(o.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-2xs transition ${
                        o.production_status === 'pending'
                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                          : o.production_status === 'in_progress'
                            ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white/15 dark:hover:bg-white/25'
                            : 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
                      }`}
                    >
                      {o.production_status === 'pending'
                        ? 'Відкрити картку'
                        : o.production_status === 'in_progress'
                          ? 'Робоча картка'
                          : 'На пакуванні ✓'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PRODUCTION WORK ORDER MODAL (JOB CARD) */}
      {selectedOrder && (() => {
        const st = selectedOrder.status_id
          ? statusMap.get(selectedOrder.status_id)
          : null;
        const isOverdue =
          Boolean(selectedOrder.deadline) &&
          selectedOrder.production_status !== 'done' &&
          (selectedOrder.deadline as string) < todayKey;
        const isToday = selectedOrder.deadline === todayKey;
        const acceptedName = selectedOrder.production_accepted_by
          ? profileMap[selectedOrder.production_accepted_by] || 'Виробник'
          : null;
        const baseSec = Number(selectedOrder.production_elapsed_seconds) || 0;
        const liveDelta = selectedOrder.production_timer_started_at
          ? Math.max(
              0,
              Math.floor(
                (nowMs -
                  new Date(selectedOrder.production_timer_started_at).getTime()) /
                  1000
              )
            )
          : 0;
        const totalSec = baseSec + liveDelta;

        return (
          <div
            onClick={() => setSelectedOrderId(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ios-glass flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-white/80 !bg-white/90 shadow-2xl dark:border-white/15 dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-900/[0.06] px-5 py-4 dark:border-white/10 sm:px-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-lg font-extrabold text-slate-900 dark:text-white">
                      Робоча картка #{selectedOrder.order_number}
                    </span>
                    {st && (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold text-slate-800 dark:text-slate-100"
                        style={{ backgroundColor: `${st.color}25` }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: st.color }}
                        />
                        {st.name}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 font-mono text-xs font-bold ${
                        isOverdue
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : isToday
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-slate-900/[0.06] text-slate-700 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      {!selectedOrder.deadline
                        ? 'Без дедлайну'
                        : isToday
                          ? 'Сьогодні'
                          : formatUaDate(selectedOrder.deadline)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Прилетіло у виробництво:{' '}
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      {new Date(
                        selectedOrder.production_arrived_at ||
                          selectedOrder.created_at
                      ).toLocaleString('uk-UA', {
                        timeZone: 'Europe/Kyiv',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>{' '}
                    · Перевірте макети перед запуском у роботу
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {canOpenOrders && (
                    <Link
                      href={`/w/${org.slug}/orders/${selectedOrder.id}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-900/10 bg-white/70 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/20"
                    >
                      Замовлення <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(null)}
                    className="rounded-xl p-2 text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
                {/* Status + Timer Banner */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/[0.05]">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {selectedOrder.production_status === 'pending' && (
                      <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                        <Clock className="h-4 w-4" />
                        Очікує прийняття в цех
                      </span>
                    )}
                    {selectedOrder.production_status === 'in_progress' && (
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          selectedOrder.production_timer_started_at
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        <UserCheck className="h-4 w-4" />
                        {selectedOrder.production_timer_started_at
                          ? `В роботі · ${acceptedName}`
                          : `На паузі · ${acceptedName}`}
                      </span>
                    )}
                    {selectedOrder.production_status === 'done' && (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Вироблено та передано на пакування{' '}
                        {acceptedName ? `(${acceptedName})` : ''}
                      </span>
                    )}
                  </div>

                  {(selectedOrder.production_status !== 'pending' ||
                    baseSec > 0) && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 font-mono text-xs font-extrabold tabular-nums ${
                        selectedOrder.production_timer_started_at
                          ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-900/[0.06] text-slate-700 dark:bg-white/10 dark:text-slate-200'
                      }`}
                    >
                      <Timer className="h-3.5 w-3.5" />
                      {formatDuration(totalSec)}
                    </span>
                  )}
                </div>

                {/* Items & Mockups */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Позиції та макети ({selectedOrder.order_items.length})
                  </h3>

                  {selectedOrder.order_items.length === 0 ? (
                    <p className="text-xs text-slate-400">Позиції не вказано</p>
                  ) : (
                    selectedOrder.order_items.map((item) => {
                      const itemMockups = extractMockupUrls(item.attributes);
                      const attrs = item.attributes
                        ? Object.entries(item.attributes).filter(
                            ([k, v]) =>
                              k !== 'Макет' &&
                              k !== 'Макети' &&
                              String(v).trim() !== ''
                          )
                        : [];

                      return (
                        <div
                          key={item.id}
                          className="space-y-3 rounded-2xl border border-white/75 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.04]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {item.name}
                            </span>
                            <span className="shrink-0 rounded-xl bg-slate-900 px-2.5 py-1 font-mono text-xs font-extrabold text-white dark:bg-white/15">
                              × {item.qty}
                            </span>
                          </div>

                          {attrs.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {attrs.map(([k, v]) => (
                                <span
                                  key={k}
                                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                                    k === 'Нанесення'
                                      ? 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200'
                                      : 'bg-slate-900/[0.05] text-slate-700 dark:bg-white/10 dark:text-slate-300'
                                  }`}
                                >
                                  {k}:{' '}
                                  <strong className="text-slate-900 dark:text-white">
                                    {v}
                                  </strong>
                                </span>
                              ))}
                            </div>
                          )}

                          {itemMockups.length > 0 ? (
                            <div className="space-y-2 rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                                <FileImage className="h-4 w-4" />
                                Прикріплені макети ({itemMockups.length})
                              </span>
                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {itemMockups.map((mockupUrl, mIdx) => (
                                  <div
                                    key={mockupUrl}
                                    className="overflow-hidden rounded-xl border border-white/80 bg-white/75 dark:border-white/10 dark:bg-black/30"
                                  >
                                    {!failedPreviewUrls[mockupUrl] && (
                                      <a
                                        href={mockupUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="block"
                                      >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={mockupUrl}
                                          alt={`Макет #${mIdx + 1} ${item.name}`}
                                          onError={() =>
                                            setFailedPreviewUrls((prev) => ({
                                              ...prev,
                                              [mockupUrl]: true,
                                            }))
                                          }
                                          className="max-h-48 w-full object-contain"
                                        />
                                      </a>
                                    )}
                                    <div className="flex items-center justify-between border-t border-slate-900/[0.06] px-2.5 py-1.5 text-[11px] dark:border-white/10">
                                      <span className="font-mono font-bold text-slate-500">
                                        Макет #{mIdx + 1}
                                      </span>
                                      <a
                                        href={mockupUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                                      >
                                        Відкрити
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] font-medium text-slate-400">
                              Макет до цієї позиції не прикріплений
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {selectedOrder.notes && (
                  <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-3.5 text-xs text-slate-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100">
                    <span className="font-bold">Коментар до замовлення:</span>{' '}
                    {selectedOrder.notes}
                  </div>
                )}

                {(selectedOrder.delivery_city || selectedOrder.ttn) && (
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Truck className="h-4 w-4 text-indigo-500" />
                    <span>
                      {selectedOrder.delivery_city}
                      {selectedOrder.ttn ? ` · ТТН ${selectedOrder.ttn}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Modal Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.06] px-5 py-4 dark:border-white/10 sm:px-6">
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  className="rounded-xl border border-slate-900/10 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-900/5 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  Закрити
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedOrder.production_status === 'pending' && (
                    <button
                      type="button"
                      disabled={updatingId === selectedOrder.id}
                      onClick={() =>
                        runProductionAction(selectedOrder.id, 'start')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/30 hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {updatingId === selectedOrder.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                      Прийняти в роботу
                    </button>
                  )}

                  {selectedOrder.production_status === 'in_progress' && (
                    <>
                      {selectedOrder.production_timer_started_at ? (
                        <button
                          type="button"
                          disabled={updatingId === selectedOrder.id}
                          onClick={() =>
                            runProductionAction(selectedOrder.id, 'pause')
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          <Pause className="h-4 w-4" />
                          Пауза
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingId === selectedOrder.id}
                          onClick={() =>
                            runProductionAction(selectedOrder.id, 'resume')
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <Play className="h-4 w-4" />
                          Продовжити
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingId === selectedOrder.id}
                        onClick={() =>
                          runProductionAction(selectedOrder.id, 'done')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {updatingId === selectedOrder.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Завершити → на пакування
                      </button>
                    </>
                  )}

                  {selectedOrder.production_status === 'done' && (
                    <button
                      type="button"
                      disabled={updatingId === selectedOrder.id}
                      onClick={() =>
                        runProductionAction(selectedOrder.id, 'reopen')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-900/5 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Повернути в роботу
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
