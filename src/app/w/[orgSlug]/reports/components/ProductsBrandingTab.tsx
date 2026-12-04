'use client';

import { Layers } from 'lucide-react';
import { fmtMoney, type ProductsReport } from './types';

interface ProductsBrandingTabProps {
  report: ProductsReport;
  currency: string;
  canViewCost: boolean;
}

export function ProductsBrandingTab({
  report,
  currency,
  canViewCost,
}: ProductsBrandingTabProps) {
  return (
    <div className="space-y-5">
      <div className="ios-glass overflow-hidden rounded-[26px] p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
          <Layers className="h-4 w-4 text-indigo-500" />
          Розбивка за типом нанесення / брендування
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {report.brandings.map((b) => (
            <div
              key={b.method}
              className="rounded-2xl border border-white/70 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/5"
            >
              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                {b.method}
              </p>
              <p className="mt-1 font-mono text-lg font-black text-indigo-600 dark:text-indigo-400">
                {fmtMoney(b.revenue)} {currency}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {b.qty} шт
                {canViewCost && b.margin !== null
                  ? ` • маржа ${fmtMoney(b.margin)} ${currency}`
                  : ''}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="ios-glass overflow-hidden rounded-[26px] p-5">
        <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
          ABC-аналіз товарів і позицій (Топ-40)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                <th className="py-2 pr-3">Товар / Позиція</th>
                <th className="py-2 px-2">Категорія</th>
                <th className="py-2 px-2 text-right">Шт</th>
                <th className="py-2 px-2 text-right">Замовл.</th>
                <th className="py-2 px-2 text-right">Виручка</th>
                <th className="py-2 px-2 text-right">Частка %</th>
                {canViewCost && (
                  <>
                    <th className="py-2 px-2 text-right">Собів.</th>
                    <th className="py-2 pl-2 text-right">Маржа</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {report.topProducts.map((p) => (
                <tr key={`${p.name}-${p.category}`}>
                  <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                    {p.name}
                  </td>
                  <td className="py-2.5 px-2 text-slate-500">{p.category}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{p.qty}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{p.ordersCount}</td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold">
                    {fmtMoney(p.revenue)} {currency}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-indigo-600 dark:text-indigo-400">
                    {p.sharePct}%
                  </td>
                  {canViewCost && (
                    <>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {fmtMoney(p.cost ?? 0)} {currency}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {fmtMoney(p.margin ?? 0)} {currency}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
