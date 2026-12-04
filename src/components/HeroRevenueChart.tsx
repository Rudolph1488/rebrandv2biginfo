'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Loader2, TrendingUp } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export interface DailyMetricPoint {
  date: string;
  label: string;
  revenue: number;
  margin: number;
  count: number;
}

interface HeroRevenueChartProps {
  orgId: string;
  data: DailyMetricPoint[];
  currencySymbol: string;
  primaryColor: string;
  canViewCost: boolean;
}

type MetricKey = 'revenue' | 'margin' | 'count';
type RangeMode = 7 | 14 | 30 | 'custom';

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function HeroRevenueChart({
  orgId,
  data,
  currencySymbol,
  primaryColor,
  canViewCost,
}: HeroRevenueChartProps) {
  const [range, setRange] = useState<RangeMode>(14);
  const [metric, setMetric] = useState<MetricKey>('revenue');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const defaultFrom = data[Math.max(0, data.length - 14)]?.date || '';
  const defaultTo = data[data.length - 1]?.date || '';
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [customData, setCustomData] = useState<DailyMetricPoint[] | null>(null);
  const [loadingCustom, setLoadingCustom] = useState(false);

  useEffect(() => {
    if (range !== 'custom' || !fromDate || !toDate) return;
    if (fromDate > toDate) return;

    let cancelled = false;
    async function loadRange() {
      setLoadingCustom(true);
      try {
        const supabase = createClient();
        const startIso = new Date(`${fromDate}T00:00:00`).toISOString();
        const endIso = new Date(`${toDate}T23:59:59.999`).toISOString();

        const { data: rows } = await supabase
          .from('orders')
          .select('created_at, total_amount, total_cost')
          .eq('org_id', orgId)
          .gte('created_at', startIso)
          .lte('created_at', endIso);

        if (cancelled) return;

        const buckets = new Map<
          string,
          { revenue: number; margin: number; count: number }
        >();
        for (const ord of rows || []) {
          const key = new Date(ord.created_at).toISOString().slice(0, 10);
          const prev = buckets.get(key) || { revenue: 0, margin: 0, count: 0 };
          const amt = Number(ord.total_amount || 0);
          const cost = Number(ord.total_cost || 0);
          buckets.set(key, {
            revenue: prev.revenue + amt,
            margin: prev.margin + (amt - cost),
            count: prev.count + 1,
          });
        }

        const start = new Date(`${fromDate}T00:00:00`);
        const end = new Date(`${toDate}T00:00:00`);
        const series: DailyMetricPoint[] = [];
        const cur = new Date(start);
        let guard = 0;
        while (cur <= end && guard < 366) {
          const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
          const label = cur.toLocaleDateString('uk-UA', {
            day: '2-digit',
            month: '2-digit',
          });
          const b = buckets.get(key) || { revenue: 0, margin: 0, count: 0 };
          series.push({
            date: key,
            label,
            revenue: b.revenue,
            margin: b.margin,
            count: b.count,
          });
          cur.setDate(cur.getDate() + 1);
          guard += 1;
        }

        setCustomData(series);
        setActiveIndex(null);
      } finally {
        if (!cancelled) setLoadingCustom(false);
      }
    }

    loadRange();
    return () => {
      cancelled = true;
    };
  }, [range, fromDate, toDate, orgId]);

  const slice = useMemo(() => {
    if (range === 'custom') {
      return customData ?? data.slice(-14);
    }
    return data.slice(-range);
  }, [data, range, customData]);

  const rangeTotals = useMemo(() => {
    const revenue = slice.reduce((sum, d) => sum + d.revenue, 0);
    const margin = slice.reduce((sum, d) => sum + d.margin, 0);
    const count = slice.reduce((sum, d) => sum + d.count, 0);
    const marginPct = revenue > 0 ? Math.round((margin / revenue) * 100) : 0;
    return { revenue, margin, count, marginPct };
  }, [slice]);

  const rangeLabel =
    range === 'custom'
      ? slice.length > 0
        ? `${slice[0].label} – ${slice[slice.length - 1].label}`
        : 'Обраний період'
      : `за ${range} днів`;

  const width = 560;
  const height = 128;
  const padX = 10;
  const padTop = 14;
  const padBottom = 10;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const { points, linePath, areaPath, maxValue } = useMemo(() => {
    const values = slice.map((d) =>
      metric === 'revenue'
        ? d.revenue
        : metric === 'margin'
          ? d.margin
          : d.count
    );
    const maxVal = Math.max(...values, 1);
    const minVal = Math.min(...values, 0);
    const span = Math.max(maxVal - minVal, 1);

    const pts = slice.map((d, idx) => {
      const val =
        metric === 'revenue'
          ? d.revenue
          : metric === 'margin'
            ? d.margin
            : d.count;
      const x =
        slice.length <= 1
          ? padX + innerW / 2
          : padX + (idx / (slice.length - 1)) * innerW;
      const y = padTop + innerH - ((val - minVal) / span) * innerH;
      return { x, y, point: d, val };
    });

    const line = buildSmoothPath(pts);
    const baseY = padTop + innerH;
    const area =
      pts.length > 0
        ? `${line} L ${pts[pts.length - 1].x.toFixed(2)} ${baseY} L ${pts[0].x.toFixed(2)} ${baseY} Z`
        : '';

    return { points: pts, linePath: line, areaPath: area, maxValue: maxVal };
  }, [slice, metric, innerW, innerH]);

  const strokeColor =
    metric === 'margin'
      ? '#10b981'
      : metric === 'count'
        ? '#6366f1'
        : primaryColor;

  const currentIdx =
    activeIndex !== null && activeIndex < points.length
      ? activeIndex
      : points.length - 1;
  const activePoint = points[currentIdx];

  const formatValue = (pt: DailyMetricPoint) => {
    if (metric === 'count') return `${pt.count} замовл.`;
    if (metric === 'margin') {
      const sign = pt.margin > 0 ? '+' : '';
      return `${sign}${pt.margin.toLocaleString('uk-UA', { maximumFractionDigits: 0 })} ${currencySymbol}`;
    }
    return `${pt.revenue.toLocaleString('uk-UA', { maximumFractionDigits: 0 })} ${currencySymbol}`;
  };

  return (
    <>
    <div className="relative mt-5 rounded-2xl border border-white/60 bg-white/45 p-3.5 lg:backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl bg-slate-900/[0.04] p-0.5 dark:bg-white/[0.06]">
          <button
            type="button"
            onClick={() => setMetric('revenue')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              metric === 'revenue'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Виручка
          </button>
          {canViewCost && (
            <button
              type="button"
              onClick={() => setMetric('margin')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                metric === 'margin'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Маржа
            </button>
          )}
          <button
            type="button"
            onClick={() => setMetric('count')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              metric === 'count'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            К-сть
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activePoint && (
            <div className="flex items-center gap-1.5 rounded-lg bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 shadow-2xs dark:bg-white/10 dark:text-slate-200">
              <span className="text-slate-400">{activePoint.point.label}</span>
              <span className="font-mono font-bold">
                {formatValue(activePoint.point)}
              </span>
            </div>
          )}
          <div className="flex items-center gap-0.5 rounded-xl bg-slate-900/[0.04] p-0.5 dark:bg-white/[0.06]">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setRange(d);
                  setActiveIndex(null);
                }}
                className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                  range === d
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {d}д
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setRange('custom');
                setActiveIndex(null);
              }}
              title="Обрати власний період"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                range === 'custom'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Calendar className="h-3 w-3" />
              <span className="hidden sm:inline">Період</span>
            </button>
          </div>
        </div>
      </div>

      {range === 'custom' && (
        <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/70 bg-white/60 px-2.5 py-2 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
          <span className="font-semibold text-slate-500 dark:text-slate-400">
            Період:
          </span>
          <input
            type="date"
            value={fromDate}
            max={toDate || undefined}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-[#131722] dark:text-white"
          />
          <span className="text-slate-400">—</span>
          <input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-[#131722] dark:text-white"
          />
          {loadingCustom && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
          )}
        </div>
      )}

      <div className="relative h-28 w-full transform-gpu select-none sm:h-32">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
          onMouseLeave={() => setActiveIndex(null)}
        >
          <defs>
            <linearGradient
              id="hero-chart-fill"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal reference lines */}
          {[0.25, 0.5, 0.75].map((ratio) => (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={padTop + innerH * ratio}
              y2={padTop + innerH * ratio}
              stroke="currentColor"
              strokeDasharray="3 4"
              className="text-slate-400/25 dark:text-white/10"
            />
          ))}

          {areaPath && (
            <path d={areaPath} fill="url(#hero-chart-fill)" />
          )}

          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Active vertical guide + glowing dot */}
          {activePoint && (
            <>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padTop}
                y2={padTop + innerH}
                stroke={strokeColor}
                strokeOpacity="0.35"
                strokeDasharray="3 3"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="6"
                fill={strokeColor}
                fillOpacity="0.22"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="3.5"
                fill="#ffffff"
                stroke={strokeColor}
                strokeWidth="2.5"
              />
            </>
          )}

          {/* Invisible hover/tap columns */}
          {points.map((pt, idx) => {
            const colWidth = innerW / Math.max(points.length, 1);
            return (
              <rect
                key={pt.point.date}
                x={pt.x - colWidth / 2}
                y={0}
                width={colWidth}
                height={height}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-400 dark:text-slate-500">
        <span>{slice[0]?.label}</span>
        <span>
          Пік:{' '}
          {metric === 'count'
            ? `${maxValue} замовл.`
            : `${maxValue.toLocaleString('uk-UA', { maximumFractionDigits: 0 })} ${currencySymbol}`}
        </span>
        <span>{slice[slice.length - 1]?.label}</span>
      </div>
    </div>

    <div className="relative mt-5 grid gap-4 border-t border-slate-900/[0.06] pt-5 dark:border-white/10 sm:grid-cols-2">
      <div>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
          Виручка ({rangeLabel}) • {rangeTotals.count} замовл.
        </p>
        <p className="mt-1.5 font-mono text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          {rangeTotals.revenue.toLocaleString('uk-UA', {
            maximumFractionDigits: 0,
          })}{' '}
          <span className="text-xl font-bold text-slate-400">
            {currencySymbol}
          </span>
        </p>
      </div>

      {canViewCost && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Чиста маржа ({rangeLabel})
          </p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <p
              className={`font-mono text-3xl font-extrabold tracking-tight sm:text-4xl ${
                rangeTotals.margin >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {rangeTotals.margin >= 0 ? '+' : ''}
              {rangeTotals.margin.toLocaleString('uk-UA', {
                maximumFractionDigits: 0,
              })}{' '}
              <span className="text-xl font-bold text-emerald-600/70 dark:text-emerald-500/80">
                {currencySymbol}
              </span>
            </p>
            <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {rangeTotals.marginPct}%
            </span>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
