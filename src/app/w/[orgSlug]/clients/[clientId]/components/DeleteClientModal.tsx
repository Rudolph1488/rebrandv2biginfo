'use client';

import { Loader2 } from 'lucide-react';

interface DeleteClientModalProps {
  open: boolean;
  contactPerson: string;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteClientModal({
  open,
  contactPerson,
  deleting,
  onClose,
  onConfirm,
}: DeleteClientModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => !deleting && onClose()}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Видалити клієнта?
        </h3>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Ви дійсно хочете видалити клієнта{' '}
          <strong className="text-slate-900 dark:text-white">
            «{contactPerson}»
          </strong>
          ? Цю дію неможливо скасувати.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
          >
            Скасувати
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Видалити
          </button>
        </div>
      </div>
    </div>
  );
}
