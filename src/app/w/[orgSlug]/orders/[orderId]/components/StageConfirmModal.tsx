'use client';

import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import type { OrderStatus } from '@/types/crm';

interface StageConfirmModalProps {
  pendingStage: OrderStatus | null;
  statuses: OrderStatus[];
  statusId: string;
  orderNumber: string | number;
  hasAnyMockup: boolean;
  deadline: string;
  modalDeadline: string;
  onChangeDeadline: (val: string) => void;
  changingStage: boolean;
  primaryColor: string;
  onClose: () => void;
  onConfirm: (targetStageId: string, deadline?: string) => void;
}

export function StageConfirmModal({
  pendingStage,
  statuses,
  statusId,
  orderNumber,
  hasAnyMockup,
  deadline,
  modalDeadline,
  onChangeDeadline,
  changingStage,
  primaryColor,
  onClose,
  onConfirm,
}: StageConfirmModalProps) {
  if (!pendingStage) return null;

  const currentStage = statuses.find((s) => s.id === statusId);
  const isCancelTarget = /скасов/i.test(pendingStage.name);
  const isFinalOrDoneTarget =
    Boolean(pendingStage.is_final) ||
    /виконан|отриман|завершен/i.test(pendingStage.name);
  const needsMockup =
    pendingStage.position > 0 &&
    !isCancelTarget &&
    !isFinalOrDoneTarget &&
    !hasAnyMockup;
  const needsDeadline =
    pendingStage.position > 0 && !isCancelTarget && !deadline;
  const canConfirm =
    !needsMockup && (!needsDeadline || Boolean(modalDeadline.trim()));

  const addDaysStr = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => !changingStage && onClose()}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Підтвердити зміну етапу?
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ви дійсно підтверджуєте переведення замовлення{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                #{orderNumber}
              </span>{' '}
              на етап{' '}
              <strong className="text-slate-900 dark:text-white">
                «{pendingStage.name}»
              </strong>
              ?
            </p>
          </div>
          <button
            type="button"
            disabled={changingStage}
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-xs font-semibold dark:border-white/10 dark:bg-white/5">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: currentStage?.color || '#94a3b8',
              }}
            />
            {currentStage?.name || 'Поточний'}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="inline-flex items-center gap-1.5 text-slate-900 dark:text-white">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: pendingStage.color || primaryColor,
              }}
            />
            {pendingStage.name}
          </span>
        </div>

        {needsMockup && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50/90 p-3 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
            Для переходу в «{pendingStage.name}» спочатку прикріпіть хоча б
            один макет у блоці «Макети до замовлення».
          </div>
        )}

        {needsDeadline && (
          <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Для переходу в «{pendingStage.name}» вкажіть дедлайн
              відвантаження:
            </p>
            <input
              type="date"
              value={modalDeadline}
              onChange={(e) => onChangeDeadline(e.target.value)}
              className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none dark:border-amber-500/30 dark:bg-[#131722] dark:text-white"
            />
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Сьогодні', days: 0 },
                { label: 'Завтра', days: 1 },
                { label: '+3 дні', days: 3 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeDeadline(addDaysStr(preset.days))}
                  className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-white/5 dark:text-amber-300"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={changingStage}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
          >
            Скасувати
          </button>
          <button
            type="button"
            disabled={changingStage || !canConfirm}
            onClick={() =>
              onConfirm(
                pendingStage.id,
                needsDeadline ? modalDeadline : undefined
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${
              isCancelTarget ? 'bg-red-600 hover:bg-red-700' : ''
            }`}
            style={
              isCancelTarget
                ? undefined
                : {
                    backgroundColor: pendingStage.color || primaryColor,
                  }
            }
          >
            {changingStage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Підтвердити
          </button>
        </div>
      </div>
    </div>
  );
}
