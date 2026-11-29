'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { OrderStatus, Organization } from '@/types/crm';
import {
  CheckSquare,
  Square,
  PackageCheck,
  Truck,
  Clock,
  ExternalLink,
  Search,
  Loader2,
  MapPin,
} from 'lucide-react';

interface PackingOrder {
  id: string;
  order_number: number;
  status_id: string | null;
  production_status?: 'pending' | 'in_progress' | 'done';
  deadline: string | null;
  delivery_city: string | null;
  delivery_warehouse: string | null;
  ttn: string | null;
  notes: string | null;
  created_at: string;
  client: { contact_person: string; phone: string | null } | null;
  order_items: Array<{
    id: string;
    name: string;
    qty: number;
    attributes?: Record<string, string> | null;
  }>;
}

export default function PackingClient({
  org,
  statuses,
  initialOrders,
}: {
  org: Organization;
  statuses: OrderStatus[];
  initialOrders: PackingOrder[];
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<PackingOrder[]>(initialOrders);
  const [tab, setTab] = useState<'ready' | 'in_work' | 'packed'>('ready');
  const [search, setSearch] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const packedStageIds = new Set(
    statuses.filter((s) => /^упакован/i.test(s.name.trim())).map((s) => s.id)
  );
  const statusMap = new Map(statuses.map((s) => [s.id, s]));

  const readyOrders = orders.filter(
    (o) =>
      o.production_status === 'done' &&
      (!o.status_id || !packedStageIds.has(o.status_id))
  );
  const packedOrders = orders.filter(
    (o) => o.status_id && packedStageIds.has(o.status_id)
  );
  const inWorkOrders = orders.filter(
    (o) =>
      o.production_status !== 'done' &&
      (!o.status_id || !packedStageIds.has(o.status_id))
  );

  const baseList =
    tab === 'ready'
      ? readyOrders
      : tab === 'packed'
        ? packedOrders
        : inWorkOrders;

  const filtered = baseList.filter((o) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      String(o.order_number).includes(q) ||
      (o.client?.contact_person || '').toLowerCase().includes(q) ||
      (o.ttn || '').toLowerCase().includes(q) ||
      o.order_items.some((i) => i.name.toLowerCase().includes(q))
    );
  });

  function toggleItemCheck(itemId: string) {
    setCheckedItems((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }

  async function handleAction(orderId: string, action: 'pack' | 'ship') {
    setBusyId(orderId);
    setErrorMsg(null);
    const res = await fetch('/api/packing/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orgId: org.id, orderId, action }),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      setErrorMsg(data.error || 'Не вдалося оновити етап');
      return;
    }

    if (action === 'ship') {
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } else {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status_id: data.targetStatusId } : o
        )
      );
    }
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
            style={{
              backgroundColor: org.primary_color,
              boxShadow: `0 10px 25px -5px ${org.primary_color}66`,
            }}
          >
            <PackageCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Пакування та відправка
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Перевірка комплектації вироблених замовлень і передача на відправку
            </p>
          </div>
        </div>
      </div>

      {/* 3 Interactive KPI Tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            key: 'ready' as const,
            label: 'Готові до пакування',
            count: readyOrders.length,
            accent: '#6366f1',
            hint: 'Вироблені, чекають перевірки',
          },
          {
            key: 'packed' as const,
            label: 'Упаковано',
            count: packedOrders.length,
            accent: '#10b981',
            hint: 'Готові до відправки НП',
          },
          {
            key: 'in_work' as const,
            label: 'Ще в роботі',
            count: inWorkOrders.length,
            accent: '#f59e0b',
            hint: 'Виробництво триває',
          },
        ].map((tile) => {
          const active = tab === tile.key;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => setTab(tile.key)}
              className={`group flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                active
                  ? 'border-transparent bg-white shadow-[0_8px_28px_rgba(15,23,42,0.06)] ring-2 dark:bg-[#111622]'
                  : 'border-white/70 bg-white/70 hover:bg-white dark:border-white/[0.08] dark:bg-[#0d1017]/80 dark:hover:bg-[#111622]'
              }`}
              style={
                active
                  ? ({ '--tw-ring-color': tile.accent } as React.CSSProperties)
                  : undefined
              }
            >
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {tile.label}
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
                  {tile.count}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">{tile.hint}</p>
              </div>
              <span
                className="h-3 w-3 rounded-full transition-transform group-hover:scale-125"
                style={{
                  backgroundColor: tile.accent,
                  boxShadow: `0 0 12px ${tile.accent}88`,
                }}
              />
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук за № замовлення, клієнтом, ТТН..."
          className="w-full rounded-xl border border-white/80 bg-white/85 py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-2xs backdrop-blur-xl outline-none focus:border-slate-400 dark:border-white/10 dark:bg-[#0d1017]/90 dark:text-white"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white/75 p-12 text-center text-sm text-slate-500 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1017]/75 dark:text-slate-400">
          У цій вкладці замовлень немає.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((o) => {
            const st = o.status_id ? statusMap.get(o.status_id) : null;
            const allChecked =
              o.order_items.length > 0 &&
              o.order_items.every((it) => checkedItems[it.id]);

            return (
              <div
                key={o.id}
                className="flex flex-col justify-between rounded-3xl border border-white/80 bg-white/85 p-5 shadow-[0_4px_24px_rgba(15,23,42,0.04)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/[0.08] dark:bg-[#0d1017]/85"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                          #{o.order_number}
                        </span>
                        {st && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                            style={{ backgroundColor: st.color || '#64748b' }}
                          >
                            {st.name}
                          </span>
                        )}
                        {o.deadline && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                            <Clock className="h-3 w-3" />{' '}
                            {new Date(o.deadline).toLocaleDateString('uk-UA')}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {o.client?.contact_person || 'Без клієнта'}
                        {o.client?.phone ? ` • ${o.client.phone}` : ''}
                      </p>
                    </div>

                    <Link
                      href={`/w/${org.slug}/orders/${o.id}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10"
                      title="Відкрити замовлення"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  </div>

                  {(o.delivery_city || o.delivery_warehouse || o.ttn) && (
                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>
                          {[o.delivery_city, o.delivery_warehouse]
                            .filter(Boolean)
                            .join(', ') || 'Доставка не вказана'}
                        </span>
                      </div>
                      {o.ttn && (
                        <p className="mt-1 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                          ТТН: {o.ttn}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Checklist of order items */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Комплектація ({o.order_items.length})
                    </p>
                    {o.order_items.map((item) => {
                      const checked = Boolean(checkedItems[item.id]);
                      const attrs = item.attributes
                        ? Object.entries(item.attributes).filter(
                            ([, v]) => v && String(v).trim()
                          )
                        : [];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleItemCheck(item.id)}
                          className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-xs transition ${
                            checked
                              ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                              : 'border-slate-200/80 bg-white hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.02]'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-semibold ${
                                checked
                                  ? 'text-emerald-800 line-through dark:text-emerald-300'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {item.name} × {item.qty}
                            </p>
                            {attrs.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {attrs.map(([k, v]) =>
                                  k === 'Макет' ? (
                                    <a
                                      key={k}
                                      href={v}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:underline dark:bg-indigo-500/20 dark:text-indigo-300"
                                    >
                                      📎 Макет
                                    </a>
                                  ) : (
                                    <span
                                      key={k}
                                      className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-white/10 dark:text-slate-300"
                                    >
                                      {k}: {v}
                                    </span>
                                  )
                                )}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-white/10">
                  {tab === 'packed' ? (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => handleAction(o.id, 'ship')}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                    >
                      {busyId === o.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Truck className="h-4 w-4" />
                      )}
                      Відправлено НП →
                    </button>
                  ) : (
                    (() => {
                      const checkedCount = o.order_items.filter(
                        (it) => checkedItems[it.id]
                      ).length;
                      const canPack =
                        o.order_items.length === 0 || allChecked;
                      return (
                        <button
                          type="button"
                          disabled={!canPack || busyId === o.id}
                          onClick={() => handleAction(o.id, 'pack')}
                          className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
                            canPack
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60'
                              : 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500'
                          }`}
                        >
                          {busyId === o.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <PackageCheck className="h-4 w-4" />
                          )}
                          {canPack
                            ? 'Усе перевірено • Упаковано ✓'
                            : `Відзначте всі позиції (${checkedCount}/${o.order_items.length})`}
                        </button>
                      );
                    })()
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
