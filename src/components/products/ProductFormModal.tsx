'use client';

import type { FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import type { BrandingMode, ProductCategoryRecord } from '@/types/crm';

interface ProductFormModalProps {
  open: boolean;
  editingId: string | null;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  inputCls: string;
  primaryColor: string;
  currencySymbol: string;
  name: string;
  onChangeName: (v: string) => void;
  sku: string;
  onChangeSku: (v: string) => void;
  categoryId: string;
  onChangeCategoryId: (v: string) => void;
  categoriesMigrationMissing: boolean;
  categories: ProductCategoryRecord[];
  brandingModeMeta: Record<BrandingMode, { short: string; badgeCls: string }>;
  salePrice: string;
  onChangeSalePrice: (v: string) => void;
  canViewCost: boolean;
  costPrice: string;
  onChangeCostPrice: (v: string) => void;
  unit: string;
  onChangeUnit: (v: string) => void;
  saving: boolean;
}

export function ProductFormModal({
  open,
  editingId,
  onClose,
  onSubmit,
  inputCls,
  primaryColor,
  currencySymbol,
  name,
  onChangeName,
  sku,
  onChangeSku,
  categoryId,
  onChangeCategoryId,
  categoriesMigrationMissing,
  categories,
  brandingModeMeta,
  salePrice,
  onChangeSalePrice,
  canViewCost,
  costPrice,
  onChangeCostPrice,
  unit,
  onChangeUnit,
  saving,
}: ProductFormModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editingId ? 'Редагувати позицію' : 'Нова позиція'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Назва *
            </label>
            <input
              required
              value={name}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Худі оверсайз / Чашка біла"
              className={inputCls}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Артикул (SKU)
              </label>
              <input
                value={sku}
                onChange={(e) => onChangeSku(e.target.value)}
                placeholder="HD-001"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Папка (категорія)
              </label>
              <select
                disabled={categoriesMigrationMissing}
                value={categoryId}
                onChange={(e) => onChangeCategoryId(e.target.value)}
                className={`${inputCls} dark:bg-[#131722]`}
              >
                <option value="">Без папки</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({brandingModeMeta[c.branding_mode].short})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Ціна ({currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={salePrice}
                onChange={(e) => onChangeSalePrice(e.target.value)}
                className={inputCls}
              />
            </div>
            {canViewCost && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Собівартість
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => onChangeCostPrice(e.target.value)}
                  className={inputCls}
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Од. виміру
              </label>
              <input
                value={unit}
                onChange={(e) => onChangeUnit(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: primaryColor }}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Зберегти
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
