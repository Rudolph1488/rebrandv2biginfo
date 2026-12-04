'use client';

import type { AuditLogRecord } from '@/types/crm';

const ACTION_LABELS: Record<string, string> = {
  'order.created': 'Створено замовлення',
  'order.updated': 'Оновлено замовлення',
  'order.status_changed': 'Змінено статус замовлення',
  'order.status_and_deduct': 'Статус + списано зі складу',
  'production.start': 'Виробництво: взято в роботу',
  'production.pause': 'Виробництво: пауза таймера',
  'production.resume': 'Виробництво: відновлено роботу',
  'production.done': 'Виробництво: завершено',
  'production.reopen': 'Виробництво: повернуто в роботу',
  'packing.packed': 'Пакування: упаковано',
  'packing.shipped': 'Пакування: відправлено НП',
  'settings.statuses_updated': 'Налаштування: оновлено етапи Канбану',
  'warehouse.receipt': 'Склад: прихід товару',
  'warehouse.write_off': 'Склад: списання',
  'warehouse.transfer': 'Склад: переміщення',
  'warehouse.adjustment': 'Склад: інвентаризація',
  'warehouse.supply': 'Склад: прийомка від постачальника',
  'cashflow.income': 'Каса: надходження',
  'cashflow.expense': 'Каса: витрата',
};

export function AuditTab({
  logs,
  auditMigrationMissing,
}: {
  logs: AuditLogRecord[];
  auditMigrationMissing: boolean;
}) {
  return (
    <div className="space-y-4">
      {auditMigrationMissing && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Виконай SQL-міграцію{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-500/20">
            0014_enterprise_audit_and_atomic_orders.sql
          </code>{' '}
          у Supabase → SQL Editor.
        </div>
      )}

      <div className="ios-glass rounded-[26px] p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Журнал аудиту дій ({logs.length})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Останні 100 подій: створення замовлень, зміни статусів, автосписання та робота виробництва
        </p>

        {logs.length === 0 ? (
          <p className="mt-6 text-center text-sm text-slate-400">
            Подій поки немає.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
            {logs.map((log) => {
              const orderNum = log.metadata?.order_number;
              return (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {ACTION_LABELS[log.action] || log.action}
                      {orderNum ? ` #${String(orderNum)}` : ''}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {log.user_email || 'Система'}
                      {log.metadata?.total_amount !== undefined &&
                        ` • Сума: ${String(log.metadata.total_amount)}`}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {new Date(log.created_at).toLocaleString('uk-UA', {
                      timeZone: 'Europe/Kyiv',
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
