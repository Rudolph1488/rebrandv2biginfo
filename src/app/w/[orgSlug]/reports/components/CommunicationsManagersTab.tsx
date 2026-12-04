'use client';

import type { CommsReport } from './types';

interface CommunicationsManagersTabProps {
  report: CommsReport;
}

export function CommunicationsManagersTab({
  report,
}: CommunicationsManagersTabProps) {
  return (
    <div className="space-y-5">
      <div className="ios-glass overflow-hidden rounded-[26px] p-5">
        <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
          Конверсія обдзвонів по категоріях / нішах ({report.totalLeads} лідів)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                <th className="py-2 pr-3">Категорія / Ніша</th>
                <th className="py-2 px-2 text-right">Усього</th>
                <th className="py-2 px-2 text-right">Опрацьовано</th>
                <th className="py-2 px-2 text-right">Цікавить / КП</th>
                <th className="py-2 px-2 text-right">Клієнти</th>
                <th className="py-2 pl-2 text-right">Конверсія %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {report.categories.map((c) => {
                const conv =
                  c.processed > 0
                    ? Math.round(((c.interested + c.converted) / c.processed) * 100)
                    : 0;
                return (
                  <tr key={c.category}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                      {c.category}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono">{c.total}</td>
                    <td className="py-2.5 px-2 text-right font-mono">{c.processed}</td>
                    <td className="py-2.5 px-2 text-right font-mono text-emerald-600">
                      {c.interested}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-700">
                      {c.converted}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono font-black">
                      {conv}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ios-glass overflow-hidden rounded-[26px] p-5">
        <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
          Ефективність менеджерів (дзвінки)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                <th className="py-2 pr-3">Менеджер</th>
                <th className="py-2 px-2 text-right">Призначено</th>
                <th className="py-2 px-2 text-right">Опрацьовано</th>
                <th className="py-2 px-2 text-right">Цікавить / КП</th>
                <th className="py-2 px-2 text-right">Клієнти</th>
                <th className="py-2 pl-2 text-right">Конверсія %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {report.managers.map((m) => (
                <tr key={m.userId}>
                  <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                    {m.name}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono">{m.assigned}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{m.called}</td>
                  <td className="py-2.5 px-2 text-right font-mono text-emerald-600">
                    {m.interested}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-700">
                    {m.converted}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono font-black">
                    {m.conv}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
