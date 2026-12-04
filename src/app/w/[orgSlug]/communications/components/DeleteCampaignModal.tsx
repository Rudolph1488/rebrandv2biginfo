'use client';

import { Loader2, X } from 'lucide-react';
import type { CallCampaignRow } from './types';

interface DeleteCampaignModalProps {
  deletingCampaign: CallCampaignRow | null;
  leadsCount: number;
  deletingInProgress: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteCampaignModal({
  deletingCampaign,
  leadsCount,
  deletingInProgress,
  onClose,
  onConfirm,
}: DeleteCampaignModalProps) {
  if (!deletingCampaign) return null;

  return (
    <div
      onClick={() => !deletingInProgress && onClose()}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ios-glass w-full max-w-md space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Видалити кампанію?
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Кампанія{' '}
              <strong className="text-slate-900 dark:text-white">
                «{deletingCampaign.name}»
              </strong>{' '}
              та всі неконвертовані контакти в ній ({leadsCount}) будуть видалені
              безповоротно.
            </p>
          </div>
          <button
            type="button"
            disabled={deletingInProgress}
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={deletingInProgress}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
          >
            Скасувати
          </button>
          <button
            type="button"
            disabled={deletingInProgress}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {deletingInProgress && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Видалити кампанію
          </button>
        </div>
      </div>
    </div>
  );
}
