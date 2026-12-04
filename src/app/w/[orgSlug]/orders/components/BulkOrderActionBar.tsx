'use client';

import { Loader2 } from 'lucide-react';
import type { OrderStatus } from '@/types/crm';

interface BulkOrderActionBarProps {
  selectedCount: number;
  statuses: OrderStatus[];
  bulkTargetStageId: string;
  onChangeTargetStage: (id: string) => void;
  bulkDeadline: string;
  onChangeDeadline: (val: string) => void;
  bulkMoving: boolean;
  primaryColor: string;
  onClearSelection: () => void;
  onBulkMove: () => void;
}

export function BulkOrderActionBar({
  selectedCount,
  statuses,
  bulkTargetStageId,
  onChangeTargetStage,
  bulkDeadline,
  onChangeDeadline,
  bulkMoving,
  primaryColor,
  onClearSelection,
  onBulkMove,
}: BulkOrderActionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-indigo-200 bg-white/95 p-3 shadow-2xl backdrop-blur-xl dark:border-indigo-500/30 dark:bg-[#0d1220]/95 lg:bottom-5">
      <div className="flex items-center gap-2.5">
        <span className="rounded-xl bg-indigo-600 px-2.5 py-1 text-xs font-extrabold text-white">
          Обрано: {selectedCount}
        </span>
        <button
          type="button"
          onClick={onClearSelection}
          className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          Зняти
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={bulkTargetStageId}
          onChange={(e) => onChangeTargetStage(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:border-white/10 dark:bg-[#131722] dark:text-white"
        >
          {statuses.map((s) => (
            <option key={s.id} value={s.id}>
              → {s.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={bulkDeadline}
          onChange={(e) => onChangeDeadline(e.target.value)}
          title="Дедлайн для замовлень без дедлайну"
          className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-[#131722] dark:text-white"
        />

        <button
          type="button"
          disabled={bulkMoving}
          onClick={onBulkMove}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-60"
          style={{ backgroundColor: primaryColor }}
        >
          {bulkMoving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Перенести
        </button>
      </div>
    </div>
  );
}
