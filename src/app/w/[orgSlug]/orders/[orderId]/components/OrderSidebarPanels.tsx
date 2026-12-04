'use client';

import Link from 'next/link';
import {
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  History,
  Loader2,
  Phone,
  User,
  Wallet,
} from 'lucide-react';
import type { AuditLogRecord, OrderRecord } from '@/types/crm';

interface OrderSidebarPanelsProps {
  orgId: string;
  orgSlug: string;
  inputCls: string;
  order: OrderRecord;
  deadline: string;
  savingDeadline: boolean;
  onQuickDeadline: (dateStr: string) => void;
  canCashflow: boolean;
  totalAmount: number;
  totalPaid: number;
  remaining: number;
  currencySymbol: string;
  paying: boolean;
  onRecordPayment: () => void;
  auditLogs: AuditLogRecord[];
}

const TIMELINE_LABELS: Record<string, string> = {
  'order.created': 'Створено замовлення',
  'order.updated': 'Оновлено позиції / дані',
  'order.status_changed': 'Змінено етап',
  'order.status_and_deduct': 'Змінено етап + списано склад',
  'production.start': 'Взято у виробництво',
  'production.pause': 'Пауза виробництва',
  'production.resume': 'Відновлено виробництво',
  'production.done': 'Виробництво завершено ✓',
  'production.reopen': 'Повернуто у виробництво',
  'packing.packed': 'Упаковано 📦',
  'packing.shipped': 'Відправлено НП 🚚',
};

export function OrderSidebarPanels({
  orgId,
  orgSlug,
  inputCls,
  order,
  deadline,
  savingDeadline,
  onQuickDeadline,
  canCashflow,
  totalAmount,
  totalPaid,
  remaining,
  currencySymbol,
  paying,
  onRecordPayment,
  auditLogs,
}: OrderSidebarPanelsProps) {
  const timeline = [...auditLogs];
  if (!timeline.some((l) => l.action === 'order.created')) {
    timeline.push({
      id: 'milestone-created',
      org_id: orgId,
      user_id: null,
      user_email: order.source_name || 'CRM',
      action: 'order.created',
      entity_type: 'order',
      entity_id: order.id,
      metadata: {},
      created_at: order.created_at,
    });
  }
  if (
    order.production_accepted_at &&
    !timeline.some((l) => l.action === 'production.start')
  ) {
    timeline.push({
      id: 'milestone-prod-start',
      org_id: orgId,
      user_id: null,
      user_email: 'Виробництво',
      action: 'production.start',
      entity_type: 'order',
      entity_id: order.id,
      metadata: {},
      created_at: order.production_accepted_at,
    });
  }
  if (
    order.production_completed_at &&
    !timeline.some((l) => l.action === 'production.done')
  ) {
    timeline.push({
      id: 'milestone-prod-done',
      org_id: orgId,
      user_id: null,
      user_email: 'Виробництво',
      action: 'production.done',
      entity_type: 'order',
      entity_id: order.id,
      metadata: {},
      created_at: order.production_completed_at,
    });
  }
  timeline.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <div className="space-y-6">
      {/* Deadline Card */}
      <div className="ios-glass rounded-[26px] p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <CalendarDays className="h-4 w-4 text-indigo-500" />
            Дедлайн відвантаження
          </h2>
          {savingDeadline && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
          )}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <input
            type="date"
            value={deadline}
            disabled={savingDeadline}
            onChange={(e) => onQuickDeadline(e.target.value)}
            className={inputCls}
          />
          {deadline && (
            <button
              type="button"
              disabled={savingDeadline}
              onClick={() => onQuickDeadline('')}
              title="Прибрати дедлайн"
              className="shrink-0 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5"
            >
              Очистити
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {[
            { label: 'Сьогодні', days: 0 },
            { label: 'Завтра', days: 1 },
            { label: '+3 дні', days: 3 },
          ].map((preset) => {
            const d = new Date();
            d.setDate(d.getDate() + preset.days);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const active = deadline === key;
            return (
              <button
                key={preset.label}
                type="button"
                disabled={savingDeadline}
                onClick={() => onQuickDeadline(key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <Link
            href={`/w/${orgSlug}/calendar`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Відкрити Календар →
          </Link>
          {deadline && (
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                order.production_status === 'done'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : order.production_status === 'in_progress'
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
              }`}
            >
              {order.production_status === 'done'
                ? 'Вироблено ✓'
                : order.production_status === 'in_progress'
                  ? 'У виробництві'
                  : 'Заявка на виробництво'}
              {(order.production_elapsed_seconds || 0) > 0 && (() => {
                const sec = Number(order.production_elapsed_seconds) || 0;
                const h = Math.floor(sec / 3600);
                const m = Math.floor((sec % 3600) / 60);
                return ` (${h > 0 ? `${h}г ` : ''}${m}хв)`;
              })()}
            </span>
          )}
        </div>
      </div>

      {/* Client Card */}
      <div className="ios-glass rounded-[26px] p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Клієнт
        </h2>
        {order.client ? (
          <div className="mt-3 space-y-2.5 text-sm">
            <p className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <User className="h-4 w-4 text-slate-400" />
              {order.client.contact_person}
            </p>
            {order.client.phone && (
              <a
                href={`tel:${order.client.phone}`}
                className="flex items-center gap-2 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <Phone className="h-3.5 w-3.5" /> {order.client.phone}
              </a>
            )}
            <Link
              href={`/w/${orgSlug}/clients/${order.client.id}`}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              Відкрити Досьє <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-400">
            Клієнт не прив&apos;язаний.
          </p>
        )}
      </div>

      {/* 1-Click Payment to Cashflow (iOS Glass Tile) */}
      {canCashflow && (
        <div className="ios-glass relative overflow-hidden rounded-[26px] p-5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-400/25 blur-2xl" />
          <h2 className="relative flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Wallet className="h-4 w-4 text-emerald-500" />
            Оплата в Касу
          </h2>

          <div className="relative mt-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Сума замовлення:
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                {totalAmount.toFixed(2)} {currencySymbol}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Сплачено:
              </span>
              <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {totalPaid.toFixed(2)} {currencySymbol}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-900/[0.06] pt-2 dark:border-white/10">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Залишок:
              </span>
              <span className="font-mono text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {remaining.toFixed(2)} {currencySymbol}
              </span>
            </div>
          </div>

          {remaining > 0 ? (
            <button
              type="button"
              disabled={paying}
              onClick={onRecordPayment}
              className="relative mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-xs font-bold text-white shadow-[0_8px_20px_-4px_rgba(16,185,129,0.55)] transition hover:bg-emerald-600 active:scale-[0.98] disabled:opacity-60"
            >
              {paying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Прийняти {remaining.toFixed(0)} {currencySymbol} в Касу
            </button>
          ) : (
            <div className="relative mt-4 rounded-2xl bg-emerald-500/15 py-2.5 text-center text-xs font-bold text-emerald-700 dark:text-emerald-300">
              ✓ Повністю оплачено
            </div>
          )}
        </div>
      )}

      {/* Order Activity Timeline */}
      <div className="ios-glass rounded-[26px] p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <History className="h-4 w-4 text-indigo-500" />
          Стрічка подій
        </h2>
        <div className="mt-3 space-y-2.5">
          {timeline.map((log) => {
            const stageLabel =
              typeof log.metadata?.stage_name === 'string'
                ? ` → ${log.metadata.stage_name}`
                : '';
            return (
              <div
                key={log.id}
                className="border-l-2 border-indigo-200 pl-3 text-xs dark:border-indigo-500/30"
              >
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {(TIMELINE_LABELS[log.action] || log.action) + stageLabel}
                </p>
                <p className="text-[11px] text-slate-400">
                  {log.user_email || 'Система'} •{' '}
                  {new Date(log.created_at).toLocaleString('uk-UA', {
                    timeZone: 'Europe/Kyiv',
                  })}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
