'use client';

import type { FormEvent } from 'react';
import { Building2, Loader2, X } from 'lucide-react';
import type { CallCampaignRow } from './types';

interface ClientsImportModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  campaigns: CallCampaignRow[];
  clientsCampaignId: string;
  onChangeCampaignId: (v: string) => void;
  clientsSegment: string;
  onChangeSegment: (v: string) => void;
  clientSegments: string[];
  importingClients: boolean;
  inputCls: string;
}

export function ClientsImportModal({
  open,
  onClose,
  onSubmit,
  campaigns,
  clientsCampaignId,
  onChangeCampaignId,
  clientsSegment,
  onChangeSegment,
  clientSegments,
  importingClients,
  inputCls,
}: ClientsImportModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="ios-glass w-full max-w-md space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <Building2 className="h-5 w-5 text-violet-500" />
            Додати з бази клієнтів
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1 text-slate-400 hover:bg-slate-900/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Кампанія
          </label>
          <select
            value={clientsCampaignId}
            onChange={(e) => onChangeCampaignId(e.target.value)}
            className={inputCls}
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Аудиторія / Група клієнтів
          </label>
          <select
            value={clientsSegment}
            onChange={(e) => onChangeSegment(e.target.value)}
            className={inputCls}
          >
            <option value="__all__">Усі клієнти з бази</option>
            {clientSegments.map((seg) => (
              <option key={seg} value={seg}>
                {seg}
              </option>
            ))}
            <option value="__empty__">Без групи</option>
          </select>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Дублікати за номером телефону автоматично пропускаються.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={importingClients}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white hover:bg-violet-700"
          >
            {importingClients && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Додати в обдзвін
          </button>
        </div>
      </form>
    </div>
  );
}
