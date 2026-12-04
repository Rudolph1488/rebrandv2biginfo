'use client';

import type { FormEvent } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { parseDelimitedRows, type CallCampaignRow } from './types';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  campaigns: CallCampaignRow[];
  importCampaignId: string;
  onChangeCampaignId: (v: string) => void;
  importCategory: string;
  onChangeCategory: (v: string) => void;
  importText: string;
  onChangeText: (v: string) => void;
  importing: boolean;
  inputCls: string;
}

export function CsvImportModal({
  open,
  onClose,
  onSubmit,
  campaigns,
  importCampaignId,
  onChangeCampaignId,
  importCategory,
  onChangeCategory,
  importText,
  onChangeText,
  importing,
  inputCls,
}: CsvImportModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="ios-glass w-full max-w-xl space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <Upload className="h-5 w-5 text-teal-500" />
            Імпорт бази (CSV / Excel)
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Кампанія
          </label>
          <select
            value={importCampaignId}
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
            Категорія для аналітики
          </label>
          <input
            value={importCategory}
            onChange={(e) => onChangeCategory(e.target.value)}
            placeholder="Напр. Стоматології (порожньо = з кампанії)"
            className={inputCls}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Завантажити CSV-файл або вставте рядки з Excel / Google Таблиць
          </label>
          <input
            type="file"
            accept=".csv,.txt,.tsv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) {
                onChangeText(await file.text());
              }
            }}
            className="mb-2 block text-xs text-slate-600 dark:text-slate-300"
          />
          <textarea
            rows={6}
            value={importText}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={'Назва;Телефон;Місто\nКлініка Смайл;0671234567;Київ\nДентал Про;+380509876543;Львів'}
            className={inputCls}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={importing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700"
          >
            {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Імпортувати ({parseDelimitedRows(importText).length})
          </button>
        </div>
      </form>
    </div>
  );
}
