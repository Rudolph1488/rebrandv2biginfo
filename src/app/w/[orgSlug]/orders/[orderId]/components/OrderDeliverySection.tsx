'use client';

import { Loader2, Save, Search, Truck } from 'lucide-react';
import type { OrderRecord } from '@/types/crm';

interface NpCityOption {
  DeliveryCity: string;
  Present: string;
}

interface NpWarehouseOption {
  Ref: string;
  Description: string;
}

interface OrderDeliverySectionProps {
  primaryColor: string;
  inputCls: string;
  order: OrderRecord;
  warehouses: { id: string; name: string }[];
  warehouseId: string;
  onChangeWarehouseId: (val: string) => void;
  ttn: string;
  onChangeTtn: (val: string) => void;
  deliveryCity: string;
  onChangeDeliveryCity: (val: string) => void;
  deliveryWarehouse: string;
  onChangeDeliveryWarehouse: (val: string) => void;
  notes: string;
  onChangeNotes: (val: string) => void;
  isEditingDelivery: boolean;
  onSetIsEditingDelivery: (val: boolean) => void;
  isEditingItems: boolean;
  saving: boolean;
  savedMsg: boolean;
  npCityRef: string;
  npWarehouseRef: string;
  onClearNpCity: () => void;
  onClearNpWarehouse: () => void;
  onPickNpCity: (city: NpCityOption) => void;
  onPickNpWarehouse: (wh: NpWarehouseOption) => void;
  npSearching: boolean;
  npWhSearching: boolean;
  npCities: NpCityOption[];
  npWarehouses: NpWarehouseOption[];
  creatingTtn: boolean;
  onSearchNpCity: () => void;
  onSearchNpWarehouses: (cityRef: string, query?: string) => void;
  onCreateTtn: () => void;
}

export function OrderDeliverySection({
  primaryColor,
  inputCls,
  order,
  warehouses,
  warehouseId,
  onChangeWarehouseId,
  ttn,
  onChangeTtn,
  deliveryCity,
  onChangeDeliveryCity,
  deliveryWarehouse,
  onChangeDeliveryWarehouse,
  notes,
  onChangeNotes,
  isEditingDelivery,
  onSetIsEditingDelivery,
  isEditingItems,
  saving,
  savedMsg,
  npCityRef,
  npWarehouseRef,
  onClearNpCity,
  onClearNpWarehouse,
  onPickNpCity,
  onPickNpWarehouse,
  npSearching,
  npWhSearching,
  npCities,
  npWarehouses,
  creatingTtn,
  onSearchNpCity,
  onSearchNpWarehouses,
  onCreateTtn,
}: OrderDeliverySectionProps) {
  return (
    <div className="ios-glass space-y-4 rounded-[26px] p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Truck className="h-4 w-4 text-slate-400" />
          Доставка, Склад і Нотатки
        </h2>
        {!isEditingDelivery && (
          <button
            type="button"
            onClick={() => onSetIsEditingDelivery(true)}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
          >
            Редагувати
          </button>
        )}
      </div>

      {!isEditingDelivery ? (
        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-white/10">
            <span className="text-xs text-slate-500">Склад:</span>
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {warehouses.find((w) => w.id === warehouseId)?.name || 'Не вказано'}
            </span>
          </div>
          <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-white/10">
            <span className="text-xs text-slate-500">ТТН Нової Пошти:</span>
            <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {ttn || '—'}
            </span>
          </div>
          <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 dark:border-white/10">
            <span className="shrink-0 text-xs text-slate-500">
              Адреса доставки:
            </span>
            <span className="text-right text-xs font-medium text-slate-800 dark:text-slate-200">
              {deliveryCity || deliveryWarehouse
                ? `${deliveryCity}${deliveryWarehouse ? `, ${deliveryWarehouse}` : ''}`
                : 'Не вказано'}
            </span>
          </div>
          {notes && (
            <div className="pt-1">
              <p className="text-xs text-slate-500">Нотатки:</p>
              <p className="mt-1 whitespace-pre-line text-xs text-slate-700 dark:text-slate-300">
                {notes}
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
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
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                ТТН Нової Пошти
              </label>
              <div className="flex gap-1.5">
                <input
                  value={ttn}
                  onChange={(e) => onChangeTtn(e.target.value)}
                  placeholder="20450000000000"
                  className={`${inputCls} font-mono`}
                />
                <button
                  type="button"
                  onClick={onCreateTtn}
                  disabled={
                    creatingTtn ||
                    !npCityRef ||
                    !npWarehouseRef ||
                    !order.client?.phone
                  }
                  title={
                    !npCityRef || !npWarehouseRef
                      ? 'Оберіть місто та відділення через пошук Нової Пошти'
                      : !order.client?.phone
                        ? 'У клієнта не вказаний телефон'
                        : 'Згенерувати ТТН в кабінеті Нової Пошти'
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  {creatingTtn && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Створити ТТН
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Місто (Нова Пошта)
              </label>
              <div className="flex gap-1.5">
                <input
                  value={deliveryCity}
                  onChange={(e) => {
                    onChangeDeliveryCity(e.target.value);
                    onClearNpCity();
                  }}
                  placeholder="Київ"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={onSearchNpCity}
                  disabled={npSearching}
                  title="Знайти місто в базі Нової Пошти"
                  className="rounded-xl border border-slate-200 px-3 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                >
                  {npSearching ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </button>
              </div>
              {npCities.length > 0 && (
                <div className="mt-1 max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-xs dark:border-white/10 dark:bg-[#131722]">
                  {npCities.map((c) => (
                    <button
                      key={c.DeliveryCity}
                      type="button"
                      onClick={() => onPickNpCity(c)}
                      className="block w-full rounded-lg px-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      {c.Present}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Відділення / Поштомат
              </label>
              <div className="flex gap-1.5">
                <input
                  value={deliveryWarehouse}
                  onChange={(e) => {
                    onChangeDeliveryWarehouse(e.target.value);
                    onClearNpWarehouse();
                  }}
                  placeholder="Відділення №5"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    onSearchNpWarehouses(npCityRef, deliveryWarehouse)
                  }
                  disabled={!npCityRef || npWhSearching}
                  title={
                    npCityRef
                      ? 'Знайти відділення в обраному місті'
                      : 'Спочатку знайдіть і оберіть місто'
                  }
                  className="rounded-xl border border-slate-200 px-3 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                >
                  {npWhSearching ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </button>
              </div>
              {npWarehouses.length > 0 && (
                <div className="mt-1 max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-xs dark:border-white/10 dark:bg-[#131722]">
                  {npWarehouses.map((w) => (
                    <button
                      key={w.Ref}
                      type="button"
                      onClick={() => onPickNpWarehouse(w)}
                      className="block w-full rounded-lg px-2 py-1 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      {w.Description}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Деталі / Нотатки
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => onChangeNotes(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: primaryColor }}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Зберегти зміни
            </button>
            <button
              type="button"
              onClick={() => onSetIsEditingDelivery(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300"
            >
              Скасувати
            </button>
          </div>
        </>
      )}

      {!isEditingDelivery && (isEditingItems || savedMsg) && (
        <div className="flex items-center gap-3 pt-1">
          {isEditingItems && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: primaryColor }}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Зберегти позиції
            </button>
          )}
          {savedMsg && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              ✓ Замовлення оновлено
            </span>
          )}
        </div>
      )}
    </div>
  );
}
