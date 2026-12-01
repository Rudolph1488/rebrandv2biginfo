'use client';

import { useMemo, useState } from 'react';

export interface DailyMetricPoint {
  date: string;
  label: string;
  revenue: number;
  margin: number;
  count: number;
}

interface HeroRevenueChartProps {
  data: DailyMetricPoint[];
  currencySymbol: string;
  primaryColor: string;
  canViewCost: boolean;
}

type MetricKey = 'revenue' | 'margin' | 'count';
type RangeDays = 7 | 14 | 30;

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
  data,
  currencySymbol,
  primaryColor,
  canViewCost,
}: HeroRevenueChartProps) {
  const [range, setRange] = useState<RangeDays>(14);
  const [metric, setMetric] = useState<MetricKey>('revenue');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const slice = useMemo(() => data.slice(-range), [data, range]);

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
    <div className="relative mt-5 rounded-2xl border border-white/60 bg-white/75 p-3.5 lg:bg-white/45 lg:backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06] dark:lg:bg-white/[0.04]">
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
            {([7, 14, 30] as RangeDays[]).map((d) => (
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
          </div>
        </div>
      </div>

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
  );
}
