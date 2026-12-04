'use client';

import type { CallCampaignRow, CallLeadRow, TeamMemberOption } from './types';

interface AnalyticsTabProps {
  teamMembers: TeamMemberOption[];
  scopedLeads: CallLeadRow[];
  campaignMap: Map<string, CallCampaignRow>;
}

export function AnalyticsTab({
  teamMembers,
  scopedLeads,
  campaignMap,
}: AnalyticsTabProps) {
  return (
    <div className="space-y-5">
      <div className="ios-glass overflow-hidden rounded-[26px]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-900/[0.06] bg-white/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Менеджер</th>
                <th className="px-5 py-3.5 text-right">Призначено</th>
                <th className="px-5 py-3.5 text-right">Опрацьовано</th>
                <th className="px-5 py-3.5 text-right">Цікавить</th>
                <th className="px-5 py-3.5 text-right">Конвертовано</th>
                <th className="px-5 py-3.5 text-right">Конверсія</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/10">
              {teamMembers.map((m) => {
                const assigned = scopedLeads.filter(
                  (l) => l.assigned_to === m.userId
                );
                const called = scopedLeads.filter(
                  (l) => l.last_called_by === m.userId
                );
                const interested = called.filter(
                  (l) => l.status === 'interested'
                ).length;
                const converted = called.filter(
                  (l) => l.status === 'converted'
                ).length;
                const convPct =
                  called.length > 0
                    ? Math.round(
                        ((interested + converted) / called.length) * 100
                      )
                    : 0;
                return (
                  <tr key={m.userId}>
                    <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white">
                      {m.name}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono">
                      {assigned.length}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold">
                      {called.length}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-teal-600 dark:text-teal-400">
                      {interested}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {converted}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-bold">
                      {convPct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-3xl border border-white/60 bg-white/75 p-5 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/65">
        <h3 className="mb-4 text-sm font-black text-slate-900 dark:text-white">
          Аналітика по категоріях / нішах
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[10px] font-black tracking-wider text-slate-400 uppercase dark:border-white/10">
                <th className="py-2 pr-3">Категорія / Ніша</th>
                <th className="py-2 px-3">Усього</th>
                <th className="py-2 px-3">Опрацьовано</th>
                <th className="py-2 px-3">Цікавить / КП</th>
                <th className="py-2 px-3">Конвертовано</th>
                <th className="py-2 pl-3">Конверсія %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {Array.from(
                scopedLeads.reduce((acc, l) => {
                  const cat =
                    l.category?.trim() ||
                    campaignMap.get(l.campaign_id)?.category?.trim() ||
                    'Без категорії';
                  const cur = acc.get(cat) ?? {
                    total: 0,
                    processed: 0,
                    interested: 0,
                    converted: 0,
                  };
                  cur.total += 1;
                  if (l.status !== 'new') cur.processed += 1;
                  if (l.status === 'interested') cur.interested += 1;
                  if (l.status === 'converted') cur.converted += 1;
                  acc.set(cat, cur);
                  return acc;
                }, new Map<string, { total: number; processed: number; interested: number; converted: number }>())
              )
                .sort((a, b) => b[1].total - a[1].total)
                .map(([cat, s]) => {
                  const conv =
                    s.processed > 0
                      ? Math.round(
                          ((s.interested + s.converted) / s.processed) * 100
                        )
                      : 0;
                  return (
                    <tr key={cat}>
                      <td className="py-3 pr-3 font-bold text-slate-900 dark:text-white">
                        {cat}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {s.total}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {s.processed}
                      </td>
                      <td className="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">
                        {s.interested}
                      </td>
                      <td className="py-3 px-3 font-bold text-emerald-700 dark:text-emerald-300">
                        {s.converted}
                      </td>
                      <td className="py-3 pl-3 font-black text-slate-900 dark:text-white">
                        {conv}%
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
