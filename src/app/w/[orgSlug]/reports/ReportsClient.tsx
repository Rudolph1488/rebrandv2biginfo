'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Download,
  Factory,
  Loader2,
  PhoneCall,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { Organization } from '@/types/crm';
import { ClientsSegmentsTab } from './components/ClientsSegmentsTab';
import { ProductsBrandingTab } from './components/ProductsBrandingTab';
import { PipelineProductionTab } from './components/PipelineProductionTab';
import { CommunicationsManagersTab } from './components/CommunicationsManagersTab';
import type {
  AnyReport,
  PeriodPreset,
  ReportTab,
} from './components/types';

function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    '\uFEFF' + headers.map(escape).join(';'),
    ...rows.map((r) => r.map(escape).join(';')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsClient({
  org,
  canViewCost,
  availableSegments,
}: {
  org: Organization;
  canViewCost: boolean;
  availableSegments: string[];
}) {
  const currency =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const [tab, setTab] = useState<ReportTab>('finance');
  const [preset, setPreset] = useState<PeriodPreset>('30d');
  const [excludeCancelled, setExcludeCancelled] = useState(true);
  const [segmentFilter, setSegmentFilter] = useState<string>('all');

  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return toDateInput(d);
  });
  const [customTo, setCustomTo] = useState(() => toDateInput(new Date()));

  const { fromParam, toParam } = useMemo(() => {
    const now = new Date();
    if (preset === 'all') return { fromParam: '', toParam: '' };
    if (preset === 'custom') return { fromParam: customFrom, toParam: customTo };
    if (preset === 'this_month') {
      return {
        fromParam: toDateInput(new Date(now.getFullYear(), now.getMonth(), 1)),
        toParam: toDateInput(now),
      };
    }
    if (preset === 'last_month') {
      return {
        fromParam: toDateInput(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        toParam: toDateInput(new Date(now.getFullYear(), now.getMonth(), 0)),
      };
    }
    const days =
      preset === '7d'
        ? 7
        : preset === '14d'
          ? 14
          : preset === '30d'
            ? 30
            : preset === '90d'
              ? 90
              : 365;
    const s = new Date(now);
    s.setDate(s.getDate() - (days - 1));
    return { fromParam: toDateInput(s), toParam: toDateInput(now) };
  }, [preset, customFrom, customTo]);

  const cacheRef = useRef<Map<string, AnyReport>>(new Map());
  const [report, setReport] = useState<AnyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preset === 'custom' && fromParam && toParam && fromParam > toParam) {
      return;
    }
    const key = `${tab}:${fromParam}:${toParam}:${excludeCancelled}:${segmentFilter}`;
    const cached = cacheRef.current.get(key);
    if (cached) {
      setReport(cached);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);

    const qs = new URLSearchParams({
      orgId: org.id,
      tab,
      excludeCancelled: String(excludeCancelled),
      segment: segmentFilter,
    });
    if (fromParam) qs.set('from', fromParam);
    if (toParam) qs.set('to', toParam);

    fetch(`/api/reports?${qs.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Помилка завантаження звіту');
        return data as AnyReport;
      })
      .then((data) => {
        cacheRef.current.set(key, data);
        setReport(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setErrorMsg(err instanceof Error ? err.message : 'Помилка запиту');
        setLoading(false);
      });

    return () => controller.abort();
  }, [org.id, tab, fromParam, toParam, excludeCancelled, segmentFilter, preset]);

  const fmt = (n: number) =>
    n.toLocaleString('uk-UA', { maximumFractionDigits: 0 });

  function handleExportCsv() {
    if (!report) return;
    if (report.tab === 'finance') {
      downloadCsv(
        `report-finance-${preset}.csv`,
        ['Джерело', 'Замовлень', 'Виручка', 'Маржа'],
        report.sources.map((s) => [
          s.source,
          s.count,
          s.revenue.toFixed(2),
          s.margin !== null ? s.margin.toFixed(2) : '',
        ])
      );
    } else if (report.tab === 'clients') {
      downloadCsv(
        `report-segments-${preset}.csv`,
        ['Аудиторія', 'Усього клієнтів', 'Повторних', 'Замовлень', 'Виручка', 'Маржа', 'Борг'],
        report.segments.map((s) => [
          s.segment,
          s.clientsTotal,
          s.repeatClients,
          s.ordersCount,
          s.revenue.toFixed(2),
          s.margin !== null ? s.margin.toFixed(2) : '',
          s.debt.toFixed(2),
        ])
      );
    } else if (report.tab === 'products') {
      downloadCsv(
        `report-products-${preset}.csv`,
        ['Товар', 'Категорія', 'Шт', 'Замовлень', 'Виручка', 'Собівартість', 'Маржа'],
        report.topProducts.map((p) => [
          p.name,
          p.category,
          p.qty,
          p.ordersCount,
          p.revenue.toFixed(2),
          p.cost !== null ? p.cost.toFixed(2) : '',
          p.margin !== null ? p.margin.toFixed(2) : '',
        ])
      );
    } else if (report.tab === 'pipeline') {
      downloadCsv(
        `report-pipeline-${preset}.csv`,
        ['Етап', 'Замовлень', 'Сума'],
        report.byStatus.map((s) => [s.name, s.count, s.sum.toFixed(2)])
      );
    } else {
      downloadCsv(
        `report-comms-${preset}.csv`,
        ['Категорія', 'Усього', 'Опрацьовано', 'Цікавить', 'Клієнти'],
        report.categories.map((c) => [
          c.category,
          c.total,
          c.processed,
          c.interested,
          c.converted,
        ])
      );
    }
  }

  const finance = report?.tab === 'finance' ? report : null;
  const clientsRep = report?.tab === 'clients' ? report : null;
  const productsRep = report?.tab === 'products' ? report : null;
  const pipelineRep = report?.tab === 'pipeline' ? report : null;
  const commsRep = report?.tab === 'comms' ? report : null;

  const maxDailyRev = finance
    ? Math.max(...finance.dailySeries.map((d) => d.revenue), 1)
    : 1;

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: org.primary_color }}
          >
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Звіти та аналітика
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Серверна аналітика по запиту: P&L, аудиторії клієнтів, маржинальність товарів, воронка та дзвінки
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!report}
          onClick={handleExportCsv}
          className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-white disabled:opacity-50 dark:text-slate-200"
        >
          <Download className="h-3.5 w-3.5 text-indigo-500" />
          Експорт CSV
        </button>
      </div>

      {/* Filters Bar */}
      <div className="ios-glass space-y-3 rounded-[26px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['7d', '7 днів'],
                ['14d', '14 днів'],
                ['30d', '30 днів'],
                ['this_month', 'Цей місяць'],
                ['last_month', 'Минулий місяць'],
                ['90d', 'Квартал'],
                ['365d', 'Рік'],
                ['all', 'Увесь час'],
                ['custom', 'Період'],
              ] as Array<[PeriodPreset, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  preset === key
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white/60 text-slate-600 hover:bg-white dark:bg-white/5 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none dark:border-white/10 dark:bg-[#131722] dark:text-slate-200"
            >
              <option value="all">Усі аудиторії клієнтів</option>
              {availableSegments.map((s) => (
                <option key={s} value={s}>
                  Аудиторія: {s}
                </option>
              ))}
              <option value="__empty__">Без групи</option>
            </select>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/60 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-white/5 dark:text-slate-200">
              <input
                type="checkbox"
                checked={excludeCancelled}
                onChange={(e) => setExcludeCancelled(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-indigo-600"
              />
              Виключати скасовані
            </label>
          </div>
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/60 pt-2.5 text-xs dark:border-white/10">
            <span className="font-semibold text-slate-500">Діапазон:</span>
            <input
              type="date"
              value={customFrom}
              max={customTo}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold dark:border-white/10 dark:bg-[#131722] dark:text-white"
            />
            <span className="text-slate-400">—</span>
            <input
              type="date"
              value={customTo}
              min={customFrom}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold dark:border-white/10 dark:bg-[#131722] dark:text-white"
            />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['finance', 'Фінанси та P&L', Wallet],
            ['clients', 'Клієнти та Аудиторії', Users],
            ['products', 'Товари та Брендування', ShoppingBag],
            ['pipeline', 'Воронка та Виробництво', Factory],
            ['comms', 'Комунікації та Менеджери', PhoneCall],
          ] as Array<[ReportTab, string, typeof Wallet]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                : 'ios-glass text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}

        {loading && (
          <span className="ml-2 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Рахуємо...
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading && !report && (
        <div className="ios-glass flex items-center justify-center rounded-[26px] p-12 text-xs font-semibold text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-500" />
          Завантаження звіту...
        </div>
      )}

      {/* TAB 1: FINANCE & P&L */}
      {finance && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Виручка (замовл.)
              </p>
              <p className="mt-1 font-mono text-xl font-black text-slate-900 dark:text-white">
                {fmt(finance.revenue)} {currency}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {finance.ordersCount} замовл. • сер. {fmt(finance.avgCheck)} {currency}
              </p>
            </div>

            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Отримано в касу
              </p>
              <p className="mt-1 font-mono text-xl font-black text-emerald-600 dark:text-emerald-400">
                {fmt(finance.cashIn)} {currency}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Реальні надходження
              </p>
            </div>

            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Дебіторка (борг)
              </p>
              <p className="mt-1 font-mono text-xl font-black text-amber-600 dark:text-amber-400">
                {fmt(finance.receivables)} {currency}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Неоплачений залишок
              </p>
            </div>

            {canViewCost && finance.cost !== null && (
              <>
                <div className="ios-glass rounded-[22px] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Собівартість
                  </p>
                  <p className="mt-1 font-mono text-xl font-black text-slate-700 dark:text-slate-200">
                    {fmt(finance.cost)} {currency}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    По товарах і нанесенню
                  </p>
                </div>

                <div className="ios-glass rounded-[22px] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Валова маржа
                  </p>
                  <p className="mt-1 font-mono text-xl font-black text-indigo-600 dark:text-indigo-400">
                    {fmt(finance.grossMargin ?? 0)} {currency}
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-indigo-500">
                    {finance.marginPct ?? 0}% рентабельність
                  </p>
                </div>

                <div className="ios-glass rounded-[22px] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Чистий прибуток
                  </p>
                  <p
                    className={`mt-1 font-mono text-xl font-black ${
                      (finance.netProfit ?? 0) >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {fmt(finance.netProfit ?? 0)} {currency}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Витрати каси: {fmt(finance.cashOut)} {currency}
                  </p>
                </div>
              </>
            )}
          </div>

          {finance.cancelledCount > 0 && excludeCancelled && (
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
              Скасовано за період: <strong>{finance.cancelledCount}</strong> замовл. на суму{' '}
              <strong>{fmt(finance.cancelledSum)} {currency}</strong> — виключено з виручки та маржі для точності звіту.
            </div>
          )}

          {/* Daily Trend Bar Chart */}
          <div className="ios-glass rounded-[26px] p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <TrendingUp className="h-4 w-4 text-indigo-500" />
              Динаміка виручки та маржі по днях
            </h3>
            {finance.dailySeries.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Немає замовлень за обраний період.
              </p>
            ) : (
              <div className="flex h-44 items-end gap-1.5 overflow-x-auto pb-2">
                {finance.dailySeries.map((d) => {
                  const revH = Math.max(4, Math.round((d.revenue / maxDailyRev) * 140));
                  const marginH =
                    canViewCost && d.margin > 0
                      ? Math.max(2, Math.round((d.margin / maxDailyRev) * 140))
                      : 0;
                  return (
                    <div
                      key={d.date}
                      className="group flex min-w-[26px] flex-1 flex-col items-center justify-end gap-1"
                      title={`${d.label}: Виручка ${fmt(d.revenue)}${currency} • Маржа ${fmt(d.margin)}${currency} (${d.count} зам.)`}
                    >
                      <div className="relative flex w-full max-w-[28px] items-end justify-center gap-0.5">
                        <div
                          className="w-full rounded-t-md bg-indigo-500/80 transition group-hover:bg-indigo-600"
                          style={{ height: `${revH}px` }}
                        />
                        {canViewCost && marginH > 0 && (
                          <div
                            className="w-1/2 rounded-t-md bg-emerald-500/85"
                            style={{ height: `${marginH}px` }}
                          />
                        )}
                      </div>
                      <span className="text-[9px] font-medium text-slate-400">
                        {d.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="ios-glass overflow-hidden rounded-[26px] p-5">
              <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
                Продажі по джерелах
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                      <th className="py-2">Джерело</th>
                      <th className="py-2 text-right">Замовл.</th>
                      <th className="py-2 text-right">Виручка</th>
                      {canViewCost && <th className="py-2 text-right">Маржа</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                    {finance.sources.map((s) => (
                      <tr key={s.source}>
                        <td className="py-2.5 font-bold text-slate-800 dark:text-slate-100">
                          {s.source}
                        </td>
                        <td className="py-2.5 text-right font-mono">{s.count}</td>
                        <td className="py-2.5 text-right font-mono font-bold">
                          {fmt(s.revenue)} {currency}
                        </td>
                        {canViewCost && (
                          <td className="py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {fmt(s.margin ?? 0)} {currency}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ios-glass overflow-hidden rounded-[26px] p-5">
              <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
                Операційні витрати (Каса)
              </h3>
              {finance.expenses.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Немає витрат у Касі за обраний період.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                        <th className="py-2">Категорія витрат</th>
                        <th className="py-2 text-right">Сума</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                      {finance.expenses.map((ex) => (
                        <tr key={ex.category}>
                          <td className="py-2.5 font-bold text-slate-800 dark:text-slate-100">
                            {ex.category}
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                            -{fmt(ex.amount)} {currency}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CLIENTS & AUDIENCE SEGMENTS */}
      {clientsRep && (
        <ClientsSegmentsTab
          report={clientsRep}
          orgSlug={org.slug}
          currency={currency}
          canViewCost={canViewCost}
          availableSegmentsCount={availableSegments.length}
        />
      )}

      {/* TAB 3: PRODUCTS & BRANDING */}
      {productsRep && (
        <ProductsBrandingTab
          report={productsRep}
          currency={currency}
          canViewCost={canViewCost}
        />
      )}

      {/* TAB 4: PIPELINE & PRODUCTION */}
      {pipelineRep && (
        <PipelineProductionTab report={pipelineRep} currency={currency} />
      )}

      {/* TAB 5: COMMUNICATIONS & MANAGERS */}
      {commsRep && <CommunicationsManagersTab report={commsRep} />}
    </div>
  );
}
