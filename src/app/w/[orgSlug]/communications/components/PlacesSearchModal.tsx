'use client';

import type { FormEvent } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import type { CallCampaignRow } from './types';

interface PlacesSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  campaigns: CallCampaignRow[];
  placesCampaignId: string;
  onChangeCampaignId: (v: string) => void;
  placesQuery: string;
  onChangeQuery: (v: string) => void;
  placesCity: string;
  onChangeCity: (v: string) => void;
  placesCategory: string;
  onChangeCategory: (v: string) => void;
  searchingPlaces: boolean;
  inputCls: string;
}

export function PlacesSearchModal({
  open,
  onClose,
  onSubmit,
  campaigns,
  placesCampaignId,
  onChangeCampaignId,
  placesQuery,
  onChangeQuery,
  placesCity,
  onChangeCity,
  placesCategory,
  onChangeCategory,
  searchingPlaces,
  inputCls,
}: PlacesSearchModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="ios-glass w-full max-w-lg space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <Sparkles className="h-5 w-5 text-indigo-500" />
            Збір бази з Google Maps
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
            value={placesCampaignId}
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

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              Ніша / запит *
            </label>
            <input
              required
              value={placesQuery}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder="Напр. стоматологія"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              Місто
            </label>
            <input
              value={placesCity}
              onChange={(e) => onChangeCity(e.target.value)}
              placeholder="Напр. Київ"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Категорія для аналітики
          </label>
          <input
            value={placesCategory}
            onChange={(e) => onChangeCategory(e.target.value)}
            placeholder="Автоматично з запиту, напр. Стоматології"
            className={inputCls}
          />
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Система автоматично витягне назву, телефон, адресу, сайт, рейтинг і відфільтрує дублікати за номером.
        </p>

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
            disabled={searchingPlaces}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            {searchingPlaces && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Знайти та зберегти
          </button>
        </div>
      </form>
    </div>
  );
}
