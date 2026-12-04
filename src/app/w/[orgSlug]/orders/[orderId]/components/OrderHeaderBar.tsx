'use client';

import Link from 'next/link';
import { ArrowRight, Check, PackageCheck, Printer, Trash2 } from 'lucide-react';
import type { AuditLogRecord, OrderRecord, OrderStatus } from '@/types/crm';

interface OrderHeaderBarProps {
  orgSlug: string;
  primaryColor: string;
  order: OrderRecord;
  statuses: OrderStatus[];
  statusId: string;
  totalAmount: number;
  currencySymbol: string;
  auditLogs: AuditLogRecord[];
  canDelete: boolean;
  onOpenInvoiceChoice: () => void;
  onSelectStage: (stage: OrderStatus) => void;
  onOpenDelete: () => void;
}

export function OrderHeaderBar({
  orgSlug,
  primaryColor,
  order,
  statuses,
  statusId,
  totalAmount,
  currencySymbol,
  auditLogs,
  canDelete,
  onOpenInvoiceChoice,
  onSelectStage,
  onOpenDelete,
}: OrderHeaderBarProps) {
  const currIdx = statuses.findIndex((s) => s.id === statusId);
  const nextStage =
    currIdx >= 0 && currIdx + 1 < statuses.length ? statuses[currIdx + 1] : null;
  const showNextBtn = Boolean(nextStage && !/скасов/i.test(nextStage.name));
  const nextLabel = nextStage
    ? currIdx === 0
      ? 'Підтвердити замовлення'
      : nextStage.is_final
        ? `Завершити: ${nextStage.name}`
        : `Далі: ${nextStage.name}`
    : '';

  return (
    <div className="ios-glass overflow-hidden rounded-[28px]">
      <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:px-7 sm:py-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
              Замовлення #{order.order_number}
            </h1>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-white/10 dark:text-slate-300">
              {order.source_name}
            </span>
            {order.stock_deducted && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                <Check className="h-3 w-3" /> Списано зі складу
              </span>
            )}
            {order.production_status === 'done' && (
              <Link
                href={`/w/${orgSlug}/packing`}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                <PackageCheck className="h-3 w-3" /> Вироблено → Пакування
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Створено{' '}
              {new Date(order.created_at).toLocaleString('uk-UA', {
                timeZone: 'Europe/Kyiv',
              })}
            </span>
            {order.client?.contact_person && (
              <>
                <span className="text-slate-300 dark:text-white/15">•</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {order.client.contact_person}
                </span>
              </>
            )}
            <span className="text-slate-300 dark:text-white/15">•</span>
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
              {totalAmount.toFixed(2)} {currencySymbol}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenInvoiceChoice}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/80 bg-white/75 px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
          >
            <Printer className="h-3.5 w-3.5 text-indigo-500" />
            Рахунок
          </button>
          {showNextBtn && nextStage && (
            <button
              type="button"
              onClick={() => onSelectStage(nextStage)}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              style={{ backgroundColor: primaryColor }}
            >
              <span>{nextLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={onOpenDelete}
              className="rounded-xl border border-slate-200/90 p-2.5 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-white/10 dark:hover:border-red-500/30 dark:hover:bg-red-500/10"
              title="Видалити замовлення"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Full-Width Segmented Stage Bar */}
      {statuses.length > 0 && (
        <div className="border-t border-slate-200/80 bg-slate-50/70 dark:border-white/[0.08] dark:bg-white/[0.02]">
          <div className="flex divide-x divide-slate-200/80 overflow-x-auto dark:divide-white/[0.07]">
            {statuses.map((st, idx) => {
              const isCancelled = /скасов/i.test(st.name);
              const isDone = currIdx > idx && !isCancelled;
              const isCurrent = currIdx === idx;
              const accent = st.color || primaryColor;
              const stageLog = auditLogs.find(
                (l) =>
                  (l.action === 'order.status_changed' ||
                    l.action === 'order.status_and_deduct') &&
                  (l.metadata?.new_status_id === st.id ||
                    l.metadata?.stage_name === st.name)
              );
              const stageTimestamp =
                stageLog?.created_at ||
                (idx === 0
                  ? order.created_at
                  : isCurrent
                    ? order.updated_at || order.created_at
                    : null);

              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => {
                    if (!isCurrent) onSelectStage(st);
                  }}
                  className={`group relative flex min-w-[116px] flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-3 py-2.5 text-xs font-semibold transition ${
                    isCurrent
                      ? 'text-white'
                      : isDone
                        ? 'bg-emerald-500/[0.06] text-emerald-700 hover:bg-emerald-500/[0.12] dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20'
                        : isCancelled
                          ? 'text-slate-400 hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/10 dark:hover:text-red-400'
                          : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-white'
                  }`}
                  style={isCurrent ? { backgroundColor: accent } : undefined}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {isDone && (
                      <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5] text-emerald-600 dark:text-emerald-400" />
                    )}
                    {!isDone && !isCurrent && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full opacity-75"
                        style={{ backgroundColor: accent }}
                      />
                    )}
                    <span>{st.name}</span>
                  </span>
                  {stageTimestamp && (isDone || isCurrent) && (
                    <span
                      className={`font-mono text-[10px] font-medium tabular-nums ${
                        isCurrent
                          ? 'text-white/85'
                          : 'text-emerald-700/75 dark:text-emerald-300/75'
                      }`}
                    >
                      {new Date(stageTimestamp).toLocaleString('uk-UA', {
                        timeZone: 'Europe/Kyiv',
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                  {isDone && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-500/70" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
