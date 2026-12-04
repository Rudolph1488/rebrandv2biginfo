'use client';

import Link from 'next/link';
import { fmtMoney, type ClientsReport } from './types';

interface ClientsSegmentsTabProps {
  report: ClientsReport;
  orgSlug: string;
  currency: string;
  canViewCost: boolean;
  availableSegmentsCount: number;
}

export function ClientsSegmentsTab({
  report,
  orgSlug,
  currency,
  canViewCost,
  availableSegmentsCount,
}: ClientsSegmentsTabProps) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Усього клієнтів у базі
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-slate-900 dark:text-white">
            {report.totalClients}
          </p>
        </div>
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Нові покупці (період)
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-indigo-600 dark:text-indigo-400">
            {report.newClientsCount}
          </p>
        </div>
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Повторні покупці
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {report.repeatClientsCount}
          </p>
        </div>
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Аудиторій / Груп
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-slate-900 dark:text-white">
            {availableSegmentsCount}
          </p>
        </div>
      </div>

      <div className="ios-glass overflow-hidden rounded-[26px] p-5">
        <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
          Аналітика по групах / аудиторіях клієнтів
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                <th className="py-2 pr-3">Група / Аудиторія</th>
                <th className="py-2 px-2 text-right">Клієнтів</th>
                <th className="py-2 px-2 text-right">Повторних</th>
                <th className="py-2 px-2 text-right">Замовлень</th>
                <th className="py-2 px-2 text-right">Виручка</th>
                <th className="py-2 px-2 text-right">Сер. чек</th>
                {canViewCost && <th className="py-2 px-2 text-right">Маржа</th>}
                <th className="py-2 pl-2 text-right">Борг</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {report.segments.map((s) => (
                <tr key={s.segment}>
                  <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                    {s.segment}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono">{s.clientsTotal}</td>
                  <td className="py-2.5 px-2 text-right font-mono text-indigo-600 dark:text-indigo-400">
                    {s.repeatClients}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono">{s.ordersCount}</td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold">
                    {fmtMoney(s.revenue)} {currency}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono">
                    {fmtMoney(s.avgCheck)} {currency}
                  </td>
                  {canViewCost && (
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {fmtMoney(s.margin ?? 0)} {currency}
                    </td>
                  )}
                  <td className="py-2.5 pl-2 text-right font-mono text-amber-600 dark:text-amber-400">
                    {fmtMoney(s.debt)} {currency}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ios-glass overflow-hidden rounded-[26px] p-5">
        <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
          Топ-30 клієнтів за виручкою
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                <th className="py-2 pr-3">Клієнт</th>
                <th className="py-2 px-2">Група</th>
                <th className="py-2 px-2 text-right">Замовл.</th>
                <th className="py-2 px-2 text-right">Виручка</th>
                {canViewCost && <th className="py-2 px-2 text-right">Маржа</th>}
                <th className="py-2 pl-2 text-right">Дебіторка</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {report.topClients.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-3">
                    <Link
                      href={`/w/${orgSlug}/clients/${row.id}`}
                      className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {row.name}
                    </Link>
                  </td>
                  <td className="py-2.5 px-2 text-slate-500">
                    {row.segment || '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono">{row.ordersCount}</td>
                  <td className="py-2.5 px-2 text-right font-mono font-bold">
                    {fmtMoney(row.revenue)} {currency}
                  </td>
                  {canViewCost && (
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {fmtMoney(row.margin ?? 0)} {currency}
                    </td>
                  )}
                  <td className="py-2.5 pl-2 text-right font-mono text-amber-600">
                    {row.debt > 0 ? `${fmtMoney(row.debt)} ${currency}` : '—'}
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
