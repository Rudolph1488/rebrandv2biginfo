'use client';

import { fmtMoney, type PipelineReport } from './types';

interface PipelineProductionTabProps {
  report: PipelineReport;
  currency: string;
}

export function PipelineProductionTab({
  report,
  currency,
}: PipelineProductionTabProps) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Очікують виробництва
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-amber-600">
            {report.prodPending}
          </p>
        </div>
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            У роботі в цеху
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-indigo-600">
            {report.prodInProgress}
          </p>
        </div>
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Вироблено
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-emerald-600">
            {report.prodDone}
          </p>
        </div>
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Прострочені дедлайни
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-rose-600">
            {report.overdue}
          </p>
        </div>
        <div className="ios-glass rounded-[22px] p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Сер. час виробництва
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-slate-900 dark:text-white">
            {report.avgProdHours !== null
              ? `${report.avgProdHours.toFixed(1)} год`
              : '—'}
          </p>
        </div>
      </div>

      <div className="ios-glass overflow-hidden rounded-[26px] p-5">
        <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
          Воронка по етапах замовлень
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                <th className="py-2 pr-3">Етап</th>
                <th className="py-2 px-3 text-right">Кількість замовлень</th>
                <th className="py-2 pl-3 text-right">Сума</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {report.byStatus.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    {row.count}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono font-bold">
                    {fmtMoney(row.sum)} {currency}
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
