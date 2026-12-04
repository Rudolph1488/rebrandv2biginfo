'use client';

import type { FormEvent } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import type { DtfRollSettings } from '@/lib/dtfCalculator';
import type { PrintOptionRecord, PrintZoneRecord } from '@/types/crm';

interface PrintOptionsTabProps {
  primaryColor: string;
  currencySymbol: string;
  inputCls: string;
  canManage: boolean;
  canViewCost: boolean;
  printOptionsMigrationMissing: boolean;
  printZonesMigrationMissing: boolean;
  dtfSettings: DtfRollSettings;
  onChangeDtfSettings: (next: DtfRollSettings) => void;
  onSaveDtfSettings: (e: FormEvent) => void;
  savingDtf: boolean;
  dtfSavedMsg: boolean;
  printZones: PrintZoneRecord[];
  zoneName: string;
  onChangeZoneName: (v: string) => void;
  zoneW: string;
  onChangeZoneW: (v: string) => void;
  zoneH: string;
  onChangeZoneH: (v: string) => void;
  savingZone: boolean;
  onSeedZones: () => void;
  onAddPrintZone: (e: FormEvent) => void;
  onDeletePrintZone: (id: string) => void;
  printOptions: PrintOptionRecord[];
  optName: string;
  onChangeOptName: (v: string) => void;
  optPrice: string;
  onChangeOptPrice: (v: string) => void;
  optCost: string;
  onChangeOptCost: (v: string) => void;
  savingOpt: boolean;
  onSeedPresets: () => void;
  onAddPrintOption: (e: FormEvent) => void;
  onDeletePrintOption: (id: string) => void;
}

export function PrintOptionsTab({
  primaryColor,
  currencySymbol,
  inputCls,
  canManage,
  canViewCost,
  printOptionsMigrationMissing,
  printZonesMigrationMissing,
  dtfSettings,
  onChangeDtfSettings,
  onSaveDtfSettings,
  savingDtf,
  dtfSavedMsg,
  printZones,
  zoneName,
  onChangeZoneName,
  zoneW,
  onChangeZoneW,
  zoneH,
  onChangeZoneH,
  savingZone,
  onSeedZones,
  onAddPrintZone,
  onDeletePrintZone,
  printOptions,
  optName,
  onChangeOptName,
  optPrice,
  onChangeOptPrice,
  optCost,
  onChangeOptCost,
  savingOpt,
  onSeedPresets,
  onAddPrintOption,
  onDeletePrintOption,
}: PrintOptionsTabProps) {
  return (
    <div className="space-y-4">
      {(printOptionsMigrationMissing || printZonesMigrationMissing) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Виконай SQL-міграцію{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-500/20">
            0013_enterprise_branding_schema.sql
          </code>{' '}
          у Supabase → SQL Editor.
        </div>
      )}

      {/* DTF Roll Calculator Settings */}
      <form
        onSubmit={onSaveDtfSettings}
        className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 shadow-2xs dark:border-indigo-500/20 dark:bg-indigo-500/5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Калькулятор DTF-рулону (авторозрахунок собівартості)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Система автоматично розкладає принти на ширину рулону з урахуванням відступів та кількості
            </p>
          </div>
          {dtfSavedMsg && (
            <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              Збережено ✓
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
              Ширина рулону (см)
            </label>
            <input
              type="number"
              step="1"
              value={dtfSettings.roll_width_cm}
              onChange={(e) =>
                onChangeDtfSettings({
                  ...dtfSettings,
                  roll_width_cm: Number(e.target.value),
                })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
              Ціна за метр ({currencySymbol})
            </label>
            <input
              type="number"
              step="1"
              value={dtfSettings.price_per_meter}
              onChange={(e) =>
                onChangeDtfSettings({
                  ...dtfSettings,
                  price_per_meter: Number(e.target.value),
                })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
              Відступ (см)
            </label>
            <input
              type="number"
              step="0.5"
              value={dtfSettings.gap_cm}
              onChange={(e) =>
                onChangeDtfSettings({
                  ...dtfSettings,
                  gap_cm: Number(e.target.value),
                })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
              Прес / перенос ({currencySymbol}/шт)
            </label>
            <input
              type="number"
              step="1"
              value={dtfSettings.press_cost_per_print}
              onChange={(e) =>
                onChangeDtfSettings({
                  ...dtfSettings,
                  press_cost_per_print: Number(e.target.value),
                })
              }
              className={inputCls}
            />
          </div>
          <div className="col-span-2 flex items-end gap-2 sm:col-span-1">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Націнка (×)
              </label>
              <input
                type="number"
                step="0.1"
                value={dtfSettings.markup_multiplier}
                onChange={(e) =>
                  onChangeDtfSettings({
                    ...dtfSettings,
                    markup_multiplier: Number(e.target.value),
                  })
                }
                className={inputCls}
              />
            </div>
            {canManage && (
              <button
                type="submit"
                disabled={savingDtf}
                className="h-[42px] shrink-0 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingDtf ? '...' : 'Зберегти'}
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Standard Print Zones Dictionary (ID-referenced) */}
      {!printZonesMigrationMissing && (
        <div className="ios-glass space-y-3 rounded-[26px] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Довідник зон нанесення ({printZones.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Стандартні зони та типові розміри для швидкого вибору в замовленнях
              </p>
            </div>
            {canManage && printZones.length === 0 && (
              <button
                type="button"
                disabled={savingZone}
                onClick={onSeedZones}
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                + Завантажити типові зони
              </button>
            )}
          </div>

          {canManage && (
            <form onSubmit={onAddPrintZone} className="grid gap-2 sm:grid-cols-4">
              <input
                required
                value={zoneName}
                onChange={(e) => onChangeZoneName(e.target.value)}
                placeholder="Напр. Серце або Спина А3"
                className={`${inputCls} sm:col-span-2`}
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="1"
                  value={zoneW}
                  onChange={(e) => onChangeZoneW(e.target.value)}
                  placeholder="Ш (см)"
                  className={inputCls}
                />
                <span className="text-xs text-slate-400">×</span>
                <input
                  type="number"
                  min="1"
                  value={zoneH}
                  onChange={(e) => onChangeZoneH(e.target.value)}
                  placeholder="В (см)"
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={savingZone}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: primaryColor }}
              >
                {savingZone ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Додати зону
              </button>
            </form>
          )}

          <div className="flex flex-wrap gap-2">
            {printZones.map((z) => (
              <span
                key={z.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                {z.name}{' '}
                <span className="font-mono text-[11px] text-slate-400">
                  ({z.default_width_cm}×{z.default_height_cm} см)
                </span>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => onDeletePrintZone(z.id)}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {canManage && (
        <form
          onSubmit={onAddPrintOption}
          className="ios-glass rounded-[26px] p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Послуги вишивки та фіксовані опції
            </h2>
            {printOptions.length === 0 && (
              <button
                type="button"
                disabled={savingOpt}
                onClick={onSeedPresets}
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                + Завантажити типові (Вишивка)
              </button>
            )}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input
              required
              value={optName}
              onChange={(e) => onChangeOptName(e.target.value)}
              placeholder="Напр. Вишивка лого на серці"
              className={`${inputCls} sm:col-span-2`}
            />
            <input
              type="number"
              step="0.01"
              value={optPrice}
              onChange={(e) => onChangeOptPrice(e.target.value)}
              placeholder="Доплата в ціну"
              className={inputCls}
            />
            <div className="flex gap-2">
              {canViewCost && (
                <input
                  type="number"
                  step="0.01"
                  value={optCost}
                  onChange={(e) => onChangeOptCost(e.target.value)}
                  placeholder="Собів."
                  className={inputCls}
                />
              )}
              <button
                type="submit"
                disabled={savingOpt}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: primaryColor }}
              >
                {savingOpt ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Додати
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {printOptions.map((opt) => (
          <div
            key={opt.id}
            className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0d1017]"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {opt.name}
              </p>
              <div className="mt-1 flex items-center gap-3 text-xs">
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  +{Number(opt.price).toFixed(0)} {currencySymbol}
                </span>
                {canViewCost && opt.cost_price !== undefined && (
                  <span className="text-slate-500 dark:text-slate-400">
                    Собів.: +{Number(opt.cost_price).toFixed(0)} {currencySymbol}
                  </span>
                )}
              </div>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => onDeletePrintOption(opt.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
