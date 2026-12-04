'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calculator,
  Check,
  Copy,
  Layers,
  Plus,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { calculateDtfNesting } from '@/lib/dtfCalculator';
import type {
  Organization,
  PrintOptionRecord,
  PrintZoneRecord,
  ProductRecord,
} from '@/types/crm';

interface Props {
  org: Organization;
  canViewCost: boolean;
  products: ProductRecord[];
  printOptions: PrintOptionRecord[];
  printZones: PrintZoneRecord[];
}

interface DtfZoneDraft {
  id: string;
  zone: string;
  widthCm: number;
  heightCm: number;
}

const FALLBACK_ZONES = ['Серце', 'Спина', 'Груди', 'Рукав', 'Капюшон'];
const QTY_PRESETS = [1, 5, 10, 25, 50, 100];

export default function CalculatorClient({
  org,
  canViewCost,
  products,
  printOptions,
  printZones,
}: Props) {
  const router = useRouter();
  const currencySymbol =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const [itemName, setItemName] = useState('Футболка');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [qty, setQty] = useState<number>(1);
  const [basePrice, setBasePrice] = useState<number>(0);
  const [baseCost, setBaseCost] = useState<number>(0);
  const [method, setMethod] = useState<'dtf' | 'embroidery' | 'none'>('dtf');

  const [draftZoneId, setDraftZoneId] = useState(printZones[0]?.id || '');
  const [draftZoneName, setDraftZoneName] = useState(
    printZones[0]?.name || FALLBACK_ZONES[0]
  );
  const [draftW, setDraftW] = useState<number>(
    Number(printZones[0]?.default_width_cm) || 10
  );
  const [draftH, setDraftH] = useState<number>(
    Number(printZones[0]?.default_height_cm) || 10
  );
  const [dtfZones, setDtfZones] = useState<DtfZoneDraft[]>([]);

  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [customExtraPrice, setCustomExtraPrice] = useState<number>(0);
  const [customExtraCost, setCustomExtraCost] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const safeQty = Math.max(1, Number(qty) || 1);

  function handleSelectProduct(prodId: string) {
    setSelectedProductId(prodId);
    if (!prodId) return;
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;
    setItemName(prod.name);
    setBasePrice(Number(prod.sale_price) || 0);
    setBaseCost(Number(prod.cost_price ?? 0) || 0);
  }

  function handleAddDtfZone() {
    const matched = draftZoneId
      ? printZones.find((z) => z.id === draftZoneId)
      : undefined;
    const zoneLabel = matched?.name || draftZoneName || 'Принт';
    setDtfZones((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        zone: zoneLabel,
        widthCm: Math.max(1, Number(draftW) || 10),
        heightCm: Math.max(1, Number(draftH) || 10),
      },
    ]);
  }

  function handleReset() {
    setSelectedProductId('');
    setItemName('Футболка');
    setQty(1);
    setBasePrice(0);
    setBaseCost(0);
    setMethod('dtf');
    setDtfZones([]);
    setSelectedOptionIds([]);
    setCustomExtraPrice(0);
    setCustomExtraCost(0);
  }

  const calculation = useMemo(() => {
    const dtfBreakdown =
      method === 'dtf'
        ? dtfZones.map((z) => {
            const calc = calculateDtfNesting({
              widthCm: z.widthCm,
              heightCm: z.heightCm,
              qty: safeQty,
              settings: org.dtf_settings,
            });
            return { ...z, calc };
          })
        : [];

    const dtfUnitPrice = dtfBreakdown.reduce(
      (sum, z) => sum + z.calc.recommendedPricePerUnit,
      0
    );
    const dtfUnitCost = dtfBreakdown.reduce(
      (sum, z) => sum + z.calc.costPerUnit,
      0
    );

    const chosenOptions =
      method !== 'none'
        ? printOptions.filter((o) => selectedOptionIds.includes(o.id))
        : [];
    const optionsUnitPrice = chosenOptions.reduce(
      (sum, o) => sum + (Number(o.price) || 0),
      0
    );
    const optionsUnitCost = chosenOptions.reduce(
      (sum, o) => sum + (Number(o.cost_price) || 0),
      0
    );

    const extraUnitPrice =
      method !== 'none' ? Math.max(0, Number(customExtraPrice) || 0) : 0;
    const extraUnitCost =
      method !== 'none' ? Math.max(0, Number(customExtraCost) || 0) : 0;

    const unitPrice = Number(
      (basePrice + dtfUnitPrice + optionsUnitPrice + extraUnitPrice).toFixed(2)
    );
    const unitCost = Number(
      (baseCost + dtfUnitCost + optionsUnitCost + extraUnitCost).toFixed(2)
    );

    const totalRevenue = Number((unitPrice * safeQty).toFixed(2));
    const totalCost = Number((unitCost * safeQty).toFixed(2));
    const totalMargin = Number((totalRevenue - totalCost).toFixed(2));
    const marginPct =
      totalRevenue > 0 ? Math.round((totalMargin / totalRevenue) * 100) : 0;

    return {
      dtfBreakdown,
      chosenOptions,
      unitPrice,
      unitCost,
      totalRevenue,
      totalCost,
      totalMargin,
      marginPct,
    };
  }, [
    method,
    dtfZones,
    safeQty,
    org.dtf_settings,
    printOptions,
    selectedOptionIds,
    customExtraPrice,
    customExtraCost,
    basePrice,
    baseCost,
  ]);

  function buildOrderNotesSummary() {
    const parts: string[] = [];
    if (method === 'dtf' && calculation.dtfBreakdown.length > 0) {
      parts.push(
        `DTF: ${calculation.dtfBreakdown
          .map((z) => `${z.zone} (${z.widthCm}×${z.heightCm} см)`)
          .join(', ')}`
      );
    }
    if (calculation.chosenOptions.length > 0) {
      parts.push(
        `Опції: ${calculation.chosenOptions.map((o) => o.name).join(', ')}`
      );
    }
    return parts.join(' | ');
  }

  async function handleCopyQuote() {
    const lines = [
      `Прорахунок: ${itemName.trim() || 'Товар'} × ${safeQty} шт`,
      `Ціна за 1 шт: ${calculation.unitPrice.toFixed(2)} ${currencySymbol}`,
      `Разом за тираж: ${calculation.totalRevenue.toFixed(2)} ${currencySymbol}`,
    ];
    const details = buildOrderNotesSummary();
    if (details) lines.push(details);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleCreateOrderFromCalc() {
    const params = new URLSearchParams({
      new: '1',
      name: itemName.trim() || 'Товар',
      qty: String(safeQty),
      price: String(calculation.unitPrice),
      cost: String(calculation.unitCost),
    });
    const details = buildOrderNotesSummary();
    if (details) params.set('notes', details);
    router.push(`/w/${org.slug}/orders?${params.toString()}`);
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/5 dark:text-white';

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: org.primary_color }}
            >
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                Калькулятор прорахунку
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Розрахунок вартості заготовки, DTF-зон на рулоні та вишивки перед створенням замовлення
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/70 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Скинути
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Inputs */}
        <div className="space-y-4 lg:col-span-7">
          {/* Card 1: Base Item */}
          <div className="ios-glass rounded-[26px] p-5">
            <h2 className="mb-3.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1. Заготовка / товар і тираж
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Обрати з номенклатури (необов’язково)
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleSelectProduct(e.target.value)}
                  className={inputCls}
                >
                  <option value="">— Ввести свою позицію вручну —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({Number(p.sale_price).toFixed(0)} {currencySymbol})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Назва позиції
                </label>
                <input
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Напр. Футболка оверсайз"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Кількість (шт)
                </label>
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                  className={inputCls}
                />
              </div>

              <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                {QTY_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQty(preset)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      safeQty === preset
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white/70 text-slate-600 hover:bg-white dark:bg-white/10 dark:text-slate-300'
                    }`}
                  >
                    {preset} шт
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Ціна заготовки за 1 шт ({currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={basePrice}
                  onChange={(e) =>
                    setBasePrice(Math.max(0, Number(e.target.value) || 0))
                  }
                  className={inputCls}
                />
              </div>

              {canViewCost && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Собівартість заготовки за 1 шт ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={baseCost}
                    onChange={(e) =>
                      setBaseCost(Math.max(0, Number(e.target.value) || 0))
                    }
                    className={inputCls}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Branding / DTF / Embroidery */}
          <div className="ios-glass rounded-[26px] p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Брендування (DTF / Вишивка)
              </h2>

              <div className="inline-flex rounded-xl bg-slate-900/5 p-1 dark:bg-white/10">
                {(
                  [
                    { id: 'dtf', label: 'DTF-друк (рулон)' },
                    { id: 'embroidery', label: 'Вишивка' },
                    { id: 'none', label: 'Без принта' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMethod(tab.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      method === tab.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'dtf' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-indigo-500/20 dark:bg-indigo-500/5">
                  <div className="min-w-[140px] flex-1">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Зона нанесення
                    </label>
                    {printZones.length > 0 ? (
                      <select
                        value={draftZoneId}
                        onChange={(e) => {
                          const z = printZones.find((p) => p.id === e.target.value);
                          setDraftZoneId(e.target.value);
                          if (z) {
                            setDraftZoneName(z.name);
                            setDraftW(Number(z.default_width_cm) || 10);
                            setDraftH(Number(z.default_height_cm) || 10);
                          }
                        }}
                        className={inputCls}
                      >
                        {printZones.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={draftZoneName}
                        onChange={(e) => setDraftZoneName(e.target.value)}
                        className={inputCls}
                      >
                        {FALLBACK_ZONES.map((z) => (
                          <option key={z} value={z}>
                            {z}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="w-20">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Ширина (см)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={draftW}
                      onChange={(e) =>
                        setDraftW(Math.max(1, Number(e.target.value) || 1))
                      }
                      className={inputCls}
                    />
                  </div>

                  <div className="w-20">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Висота (см)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={draftH}
                      onChange={(e) =>
                        setDraftH(Math.max(1, Number(e.target.value) || 1))
                      }
                      className={inputCls}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleAddDtfZone}
                    className="inline-flex h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Додати зону
                  </button>
                </div>

                {dtfZones.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300/70 py-4 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                    Додайте хоча б одну зону DTF (наприклад, «Серце» 10×10 см або «Спина» 28×35 см).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {calculation.dtfBreakdown.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/70 bg-white/70 px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/5"
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {item.zone}
                          </span>{' '}
                          <span className="text-slate-500 dark:text-slate-400">
                            ({item.widthCm}×{item.heightCm} см • {item.calc.perRow}/ряд •{' '}
                            {item.calc.meters} м)
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            +{item.calc.recommendedPricePerUnit.toFixed(0)} {currencySymbol}/шт
                          </span>
                          {canViewCost && (
                            <span className="font-mono text-[11px] text-slate-500">
                              собів. {item.calc.costPerUnit.toFixed(1)} {currencySymbol}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setDtfZones((prev) =>
                                prev.filter((z) => z.id !== item.id)
                              )
                            }
                            className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {method !== 'none' && (
              <div className="mt-4 space-y-3 border-t border-slate-200/70 pt-3.5 dark:border-white/10">
                {printOptions.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Додаткові опції / послуги з налаштувань
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {printOptions.map((opt) => {
                        const active = selectedOptionIds.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setSelectedOptionIds((prev) =>
                                active
                                  ? prev.filter((id) => id !== opt.id)
                                  : [...prev, opt.id]
                              )
                            }
                            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                              active
                                ? 'border-indigo-500 bg-indigo-600 text-white'
                                : 'border-slate-200/80 bg-white/75 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                            }`}
                          >
                            {opt.name} (+{Number(opt.price).toFixed(0)} {currencySymbol})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Додаткова націнка / робота за 1 шт ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={customExtraPrice}
                      onChange={(e) =>
                        setCustomExtraPrice(
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      className={inputCls}
                    />
                  </div>
                  {canViewCost && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Додаткова собівартість за 1 шт ({currencySymbol})
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={customExtraCost}
                        onChange={(e) =>
                          setCustomExtraCost(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        className={inputCls}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Summary */}
        <div className="lg:col-span-5">
          <div className="ios-glass sticky top-20 rounded-[28px] p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Layers className="h-3.5 w-3.5" />
                Підсумок прорахунку
              </span>
              <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                {safeQty} шт
              </span>
            </div>

            {/* Main totals */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/70 bg-white/70 p-4 dark:border-white/10 dark:bg-white/5">
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Ціна за 1 шт
                </p>
                <p className="mt-0.5 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  {calculation.unitPrice.toLocaleString('uk-UA', {
                    maximumFractionDigits: 2,
                  })}{' '}
                  {currencySymbol}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Разом ({safeQty} шт)
                </p>
                <p
                  className="mt-0.5 text-2xl font-black tracking-tight"
                  style={{ color: org.primary_color }}
                >
                  {calculation.totalRevenue.toLocaleString('uk-UA', {
                    maximumFractionDigits: 2,
                  })}{' '}
                  {currencySymbol}
                </p>
              </div>
            </div>

            {canViewCost && (
              <div className="mt-3 flex items-center justify-between rounded-2xl bg-slate-900/[0.04] px-4 py-2.5 text-xs dark:bg-white/[0.05]">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Собівартість:{' '}
                  </span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {calculation.totalCost.toFixed(2)} {currencySymbol}
                  </span>
                  <span className="ml-1 text-[11px] text-slate-400">
                    ({calculation.unitCost.toFixed(2)}/шт)
                  </span>
                </div>
                <div
                  className={`font-mono font-extrabold ${
                    calculation.totalMargin >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  +{calculation.totalMargin.toFixed(0)} {currencySymbol} (
                  {calculation.marginPct}%)
                </div>
              </div>
            )}

            {/* Breakdown */}
            <div className="mt-4 space-y-2 border-t border-slate-200/70 pt-3.5 text-xs dark:border-white/10">
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span>Заготовка: {itemName.trim() || 'Товар'}</span>
                <span className="font-mono font-semibold">
                  {basePrice.toFixed(2)} {currencySymbol}/шт
                </span>
              </div>

              {calculation.dtfBreakdown.map((z) => (
                <div
                  key={z.id}
                  className="flex items-center justify-between text-indigo-700 dark:text-indigo-300"
                >
                  <span>
                    DTF {z.zone} ({z.widthCm}×{z.heightCm} см)
                  </span>
                  <span className="font-mono font-semibold">
                    +{z.calc.recommendedPricePerUnit.toFixed(2)} {currencySymbol}/шт
                  </span>
                </div>
              ))}

              {calculation.chosenOptions.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between text-slate-700 dark:text-slate-300"
                >
                  <span>Опція: {o.name}</span>
                  <span className="font-mono font-semibold">
                    +{Number(o.price).toFixed(2)} {currencySymbol}/шт
                  </span>
                </div>
              ))}

              {method !== 'none' && customExtraPrice > 0 && (
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                  <span>Додаткова робота</span>
                  <span className="font-mono font-semibold">
                    +{customExtraPrice.toFixed(2)} {currencySymbol}/шт
                  </span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={handleCreateOrderFromCalc}
                className="flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-110"
                style={{ backgroundColor: org.primary_color }}
              >
                <ShoppingCart className="h-4 w-4" />
                Створити замовлення з цим прорахунком
              </button>

              <button
                type="button"
                onClick={handleCopyQuote}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/80 bg-white/75 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Скопійовано!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Скопіювати прорахунок для клієнта
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 flex items-center justify-center gap-1 text-[11px] text-slate-400">
              <Sparkles className="h-3 w-3" />
              Тарифи рулону та маржа беруться з Налаштувань DTF
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
