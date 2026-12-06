'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import { ImagePlus, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import NovaPoshtaPicker from '@/components/NovaPoshtaPicker';
import type {
  BrandingMode,
  ClientRecord,
  OrderStatus,
  PriceTier,
  PrintZoneRecord,
  ProductRecord,
} from '@/types/crm';

export interface DtfZoneItem {
  printZoneId: string | null;
  zone: string;
  widthCm: number;
  heightCm: number;
}

export interface DraftItem {
  productId: string;
  name: string;
  qty: number | '';
  basePrice: number;
  baseCost: number;
  unitPrice: number | '';
  unitCost: number;
  brandingMode: BrandingMode;
  apparelMethod: 'dtf' | 'embroidery';
  selectedOptionIds: string[];
  dtfZones: DtfZoneItem[];
  draftZoneId: string;
  draftZone: string;
  draftW: number | '';
  draftH: number | '';
  color: string;
  size: string;
  mockupUrl: string;
}

interface CreateOrderModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  orgId: string;
  orgSlug: string;
  primaryColor: string;
  currencySymbol: string;
  inputCls: string;
  statuses: OrderStatus[];
  warehouses: { id: string; name: string }[];
  printZones: PrintZoneRecord[];
  selectedClient: ClientRecord | null;
  onClearClient: () => void;
  clientQuery: string;
  onChangeClientQuery: (v: string) => void;
  clientDropdownOpen: boolean;
  onSetClientDropdownOpen: (v: boolean) => void;
  clientSearching: boolean;
  clientOptions: ClientRecord[];
  onSelectClient: (c: ClientRecord) => void;
  onOpenInlineClientCreate: () => void;
  statusId: string;
  onChangeStatusId: (v: string) => void;
  warehouseId: string;
  onChangeWarehouseId: (v: string) => void;
  creatingClientOpen: boolean;
  onCloseInlineClient: () => void;
  newClientName: string;
  onChangeNewClientName: (v: string) => void;
  newClientPhone: string;
  onChangeNewClientPhone: (v: string) => void;
  newClientCompany: string;
  onChangeNewClientCompany: (v: string) => void;
  savingNewClient: boolean;
  onCreateInlineClient: () => void;
  items: DraftItem[];
  onChangeItems: (items: DraftItem[]) => void;
  emptyDraftItem: (firstZone?: PrintZoneRecord) => DraftItem;
  activeItemIdx: number | null;
  onSetActiveItemIdx: React.Dispatch<React.SetStateAction<number | null>>;
  productOptions: ProductRecord[];
  onPickProduct: (idx: number, p: ProductRecord) => void;
  recalcItemWithOptions: (
    item: DraftItem,
    optionIds: string[],
    zones: DtfZoneItem[],
    qtyOverride?: number
  ) => DraftItem;
  uploadingMockupIdx: number | null;
  onMockupUpload: (idx: number, file: File) => void;
  canViewCost: boolean;
  totalCost: number;
  totalBaseCost: number;
  totalPrintCost: number;
  totalMargin: number;
  totalMarginPct: number;
  totalAmount: number;
  deliveryCity: string;
  onChangeDeliveryCity: (v: string) => void;
  deliveryWarehouse: string;
  onChangeDeliveryWarehouse: (v: string) => void;
  ttn: string;
  onChangeTtn: (v: string) => void;
  notes: string;
  onChangeNotes: (v: string) => void;
  priceTiers?: PriceTier[];
  selectedTierId?: string;
  onChangePriceTier?: (tierId: string) => void;
  saving: boolean;
}

export function CreateOrderModal({
  open,
  onClose,
  onSubmit,
  orgId,
  orgSlug,
  primaryColor,
  currencySymbol,
  inputCls,
  statuses,
  warehouses,
  printZones,
  selectedClient,
  onClearClient,
  clientQuery,
  onChangeClientQuery,
  clientDropdownOpen,
  onSetClientDropdownOpen,
  clientSearching,
  clientOptions,
  onSelectClient,
  onOpenInlineClientCreate,
  statusId,
  onChangeStatusId,
  warehouseId,
  onChangeWarehouseId,
  creatingClientOpen,
  onCloseInlineClient,
  newClientName,
  onChangeNewClientName,
  newClientPhone,
  onChangeNewClientPhone,
  newClientCompany,
  onChangeNewClientCompany,
  savingNewClient,
  onCreateInlineClient,
  items,
  onChangeItems,
  emptyDraftItem,
  activeItemIdx,
  onSetActiveItemIdx,
  productOptions,
  onPickProduct,
  recalcItemWithOptions,
  uploadingMockupIdx,
  onMockupUpload,
  canViewCost,
  totalCost,
  totalBaseCost,
  totalPrintCost,
  totalMargin,
  totalMarginPct,
  totalAmount,
  deliveryCity,
  onChangeDeliveryCity,
  deliveryWarehouse,
  onChangeDeliveryWarehouse,
  ttn,
  onChangeTtn,
  notes,
  onChangeNotes,
  priceTiers = [],
  selectedTierId = '',
  onChangePriceTier,
  saving,
}: CreateOrderModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Нове замовлення
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Клієнт (пошук або новий)
              </label>
              {selectedClient ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">
                      {selectedClient.contact_person}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {[selectedClient.phone, selectedClient.company_name]
                        .filter(Boolean)
                        .join(' • ') || 'Без телефону'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClearClient}
                    className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-white/60 hover:text-slate-700 dark:hover:bg-white/10"
                    title="Змінити клієнта"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={clientQuery}
                      onFocus={() => onSetClientDropdownOpen(true)}
                      onChange={(e) => {
                        onChangeClientQuery(e.target.value);
                        onSetClientDropdownOpen(true);
                      }}
                      placeholder="ПІБ, телефон або компанія..."
                      className={`${inputCls} pl-8 pr-7`}
                    />
                    {clientSearching && (
                      <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-400" />
                    )}
                  </div>

                  {clientDropdownOpen && (
                    <div className="absolute z-30 mt-1 max-h-56 w-full min-w-[260px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#1a1f2e]">
                      {clientOptions.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSelectClient(c)}
                          className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {c.contact_person}
                            {c.company_name ? ` (${c.company_name})` : ''}
                          </span>
                          {c.phone && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {c.phone}
                            </span>
                          )}
                        </button>
                      ))}
                      {clientOptions.length === 0 && !clientSearching && (
                        <p className="px-2.5 py-2 text-xs text-slate-400">
                          Клієнта не знайдено
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={onOpenInlineClientCreate}
                        className="mt-1 flex w-full items-center gap-1.5 rounded-lg border-t border-slate-100 px-2.5 py-2 text-left text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-white/10 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Створити нового клієнта
                        {clientQuery.trim() ? ` «${clientQuery.trim()}»` : ''}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Етап
              </label>
              <select
                value={statusId}
                onChange={(e) => onChangeStatusId(e.target.value)}
                className={inputCls}
              >
                {statuses.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Склад відвантаження
              </label>
              <select
                value={warehouseId}
                onChange={(e) => onChangeWarehouseId(e.target.value)}
                className={inputCls}
              >
                <option value="">— Без складу —</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {creatingClientOpen && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  Новий клієнт
                </span>
                <button
                  type="button"
                  onClick={onCloseInlineClient}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  value={newClientName}
                  onChange={(e) => onChangeNewClientName(e.target.value)}
                  placeholder="ПІБ / Контактна особа *"
                  className={inputCls}
                />
                <input
                  value={newClientPhone}
                  onChange={(e) => onChangeNewClientPhone(e.target.value)}
                  placeholder="Телефон"
                  className={inputCls}
                />
                <input
                  value={newClientCompany}
                  onChange={(e) => onChangeNewClientCompany(e.target.value)}
                  placeholder="Юр. особа / Компанія"
                  className={inputCls}
                />
              </div>
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  disabled={
                    savingNewClient ||
                    (!newClientName.trim() && !newClientCompany.trim())
                  }
                  onClick={onCreateInlineClient}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingNewClient && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Зберегти і вибрати клієнта
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Позиції замовлення
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {priceTiers.length > 0 && onChangePriceTier && (
                  <select
                    value={selectedTierId}
                    onChange={(e) => onChangePriceTier(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                    title="Група цін (коефіцієнт до собівартості)"
                  >
                    <option value="">Базова ціна (з номенклатури)</option>
                    {priceTiers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (×{t.coefficient})
                      </option>
                    ))}
                  </select>
                )}
                <Link
                  href={`/w/${orgSlug}/calculator`}
                  className="text-xs font-semibold text-slate-500 hover:text-indigo-600 hover:underline dark:text-slate-400 dark:hover:text-indigo-400"
                >
                  Калькулятор →
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    onChangeItems([...items, emptyDraftItem(printZones[0])])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Додати позицію
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 border-b border-slate-200/60 pb-2.5 last:border-0 last:pb-0 dark:border-white/10"
                >
                  <div className="relative col-span-12 sm:col-span-7">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      value={item.name}
                      onFocus={() => onSetActiveItemIdx(idx)}
                      onBlur={() =>
                        setTimeout(
                          () =>
                            onSetActiveItemIdx((curr) =>
                              curr === idx ? null : curr
                            ),
                          150
                        )
                      }
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = {
                          ...item,
                          productId: '',
                          name: e.target.value,
                        };
                        onChangeItems(next);
                        onSetActiveItemIdx(idx);
                      }}
                      placeholder="Пошук товару (назва, SKU) або своя позиція..."
                      className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-2.5 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white"
                    />
                    {activeItemIdx === idx && productOptions.length > 0 && (
                      <div className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-[#1a1f2e]">
                        {productOptions.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              onPickProduct(idx, p);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-white/10"
                          >
                            <span className="truncate font-medium text-slate-900 dark:text-white">
                              {p.name}
                              {p.sku ? (
                                <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                                  ({p.sku})
                                </span>
                              ) : null}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {Number(p.sale_price).toFixed(0)} {currencySymbol}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={item.qty}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const next = [...items];
                      if (raw === '') {
                        next[idx] = { ...item, qty: '' };
                      } else {
                        const nextQty = Math.max(1, Number(raw) || 1);
                        next[idx] =
                          item.dtfZones.length > 0 ||
                          item.selectedOptionIds.length > 0
                            ? recalcItemWithOptions(
                                item,
                                item.selectedOptionIds,
                                item.dtfZones,
                                nextQty
                              )
                            : { ...item, qty: nextQty };
                      }
                      onChangeItems(next);
                    }}
                    onBlur={() => {
                      if (item.qty === '' || Number(item.qty) < 1) {
                        const next = [...items];
                        next[idx] = { ...item, qty: 1 };
                        onChangeItems(next);
                      }
                    }}
                    placeholder="К-ть"
                    className="col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white sm:col-span-2"
                  />

                  <input
                    type="number"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const numVal = raw === '' ? 0 : Number(raw);
                      const brandingOnlyPrice =
                        Number(
                          recalcItemWithOptions(
                            { ...item, basePrice: 0 },
                            item.selectedOptionIds,
                            item.dtfZones
                          ).unitPrice
                        ) || 0;
                      const next = [...items];
                      next[idx] = {
                        ...item,
                        unitPrice: raw === '' ? '' : numVal,
                        basePrice: Math.max(
                          0,
                          Number((numVal - brandingOnlyPrice).toFixed(2))
                        ),
                      };
                      onChangeItems(next);
                    }}
                    onBlur={() => {
                      if (item.unitPrice === '') {
                        const next = [...items];
                        next[idx] = {
                          ...item,
                          unitPrice: 0,
                          basePrice: 0,
                        };
                        onChangeItems(next);
                      }
                    }}
                    placeholder="Ціна"
                    className="col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white sm:col-span-2"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      onChangeItems(items.filter((_, i) => i !== idx))
                    }
                    className="col-span-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 sm:col-span-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                  {/* Mockup link & upload */}
                  <div className="col-span-12 pt-1">
                    <div className="grid grid-cols-12 gap-1.5">
                      <input
                        value={item.mockupUrl}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = { ...item, mockupUrl: e.target.value };
                          onChangeItems(next);
                        }}
                        placeholder="Лінк на макет або завантажте прев'ю →"
                        className="col-span-8 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-white/10 dark:bg-white/5 dark:text-white sm:col-span-9"
                      />
                      <label className="col-span-4 inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 px-2 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 sm:col-span-3">
                        {uploadingMockupIdx === idx ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5" />
                        )}
                        <span>{item.mockupUrl ? 'Оновити' : 'Макет'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) onMockupUpload(idx, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5 dark:border-white/10">
              {canViewCost && totalCost > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Собівартість:{' '}
                    <strong className="font-mono text-slate-700 dark:text-slate-200">
                      {totalCost.toFixed(2)} {currencySymbol}
                    </strong>
                    {totalBaseCost > 0 && totalPrintCost > 0 && (
                      <span className="ml-1.5 text-[11px]">
                        (заготовки {totalBaseCost.toFixed(0)}
                        {currencySymbol} + нанесення{' '}
                        {totalPrintCost.toFixed(0)}
                        {currencySymbol})
                      </span>
                    )}
                  </span>
                  <span
                    className={`font-semibold ${
                      totalMargin >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    Маржа: {totalMargin >= 0 ? '+' : ''}
                    {totalMargin.toFixed(2)} {currencySymbol} ({totalMarginPct}%)
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Разом до сплати:
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  {totalAmount.toFixed(2)} {currencySymbol}
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <NovaPoshtaPicker
              orgId={orgId}
              city={deliveryCity}
              warehouse={deliveryWarehouse}
              onCityChange={onChangeDeliveryCity}
              onWarehouseChange={onChangeDeliveryWarehouse}
              cityPlaceholder="Місто (НП)"
              warehousePlaceholder="Відділення НП"
              showLabels={false}
              inputClassName={inputCls}
            />
            <input
              value={ttn}
              onChange={(e) => onChangeTtn(e.target.value)}
              placeholder="ТТН (якщо вже є)"
              className={`${inputCls} font-mono`}
            />
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="Коментар до замовлення..."
            className={inputCls}
          />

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
              Створити замовлення
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
