'use client';

import Link from 'next/link';
import { Download, Printer, X } from 'lucide-react';

interface InvoiceChoiceModalProps {
  open: boolean;
  orgSlug: string;
  primaryColor: string;
  orderId: string;
  orderNumber: string | number;
  onClose: () => void;
}

export function InvoiceChoiceModal({
  open,
  orgSlug,
  primaryColor,
  orderId,
  orderNumber,
  onClose,
}: InvoiceChoiceModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm space-y-3 rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#0d1017] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Рахунок-фактура #{orderNumber}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Оберіть дію — завантажити PDF на телефон/ПК чи одразу відкрити друк:
        </p>
        <div className="space-y-2 pt-1">
          <Link
            href={`/w/${orgSlug}/orders/${orderId}/invoice?action=download`}
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Завантажити PDF
          </Link>
          <Link
            href={`/w/${orgSlug}/orders/${orderId}/invoice?action=print`}
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold text-white shadow-sm hover:brightness-110"
            style={{ backgroundColor: primaryColor }}
          >
            <Printer className="h-4 w-4" />
            Друкувати
          </Link>
          <Link
            href={`/w/${orgSlug}/orders/${orderId}/invoice`}
            onClick={onClose}
            className="flex w-full items-center justify-center rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
          >
            Переглянути / Скопіювати реквізити
          </Link>
        </div>
      </div>
    </div>
  );
}
