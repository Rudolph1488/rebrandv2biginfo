'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DEFAULT_DTF_SETTINGS,
  type DtfRollSettings,
} from '@/lib/dtfCalculator';
import { CategoryModal } from '@/components/products/CategoryModal';
import { ProductDossierDrawer } from '@/components/products/ProductDossierDrawer';
import { PrintOptionsTab } from '@/components/products/PrintOptionsTab';
import { ProductFormModal } from '@/components/products/ProductFormModal';
import type {
  BrandingMode,
  Organization,
  PrintOptionRecord,
  PrintZoneRecord,
  ProductCategoryRecord,
  ProductRecord,
  WarehouseStockRecord,
} from '@/types/crm';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Layers,
  Package,
  Folder,
  FolderPlus,
  Warehouse,
  RefreshCw,
  Loader2,
  ArrowLeft,
} from 'lucide-react';

const DEFAULT_PRINT_PRESETS = [
  { name: 'Вишивка лого (серце)', price: 180, cost_price: 60 },
  { name: 'Вишивка спина', price: 320, cost_price: 110 },
  { name: 'Вишивка рукав', price: 150, cost_price: 50 },
];

const DEFAULT_ZONE_PRESETS = [
  { name: 'Серце', default_width_cm: 10, default_height_cm: 10 },
  { name: 'Груди', default_width_cm: 26, default_height_cm: 10 },
  { name: 'Спина А4', default_width_cm: 21, default_height_cm: 29 },
  { name: 'Спина А3', default_width_cm: 29, default_height_cm: 40 },
  { name: 'Плече / Рукав', default_width_cm: 10, default_height_cm: 10 },
  { name: 'Капюшон', default_width_cm: 12, default_height_cm: 12 },
];

const DEFAULT_CATEGORY_PRESETS: Array<{
  name: string;
  branding_mode: BrandingMode;
}> = [
  { name: 'Одяг', branding_mode: 'apparel' },
  { name: 'Чашки', branding_mode: 'sublimation' },
  { name: 'Бейджі', branding_mode: 'sublimation' },
];

const BRANDING_MODE_META: Record<
  BrandingMode,
  { short: string; badgeCls: string }
> = {
  apparel: {
    short: 'DTF / Вишивка',
    badgeCls:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  },
  sublimation: {
    short: 'Сублімація',
    badgeCls:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  none: {
    short: 'Звичайний',
    badgeCls:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/10',
  },
};

export default function ProductsClient({
  org,
  initialProducts,
  initialTotalCount,
  initialUncategorizedCount = 0,
  initialCountsByCategory = {},
  initialBrandsByCategory = {},
  initialCategories = [],
  initialStock = [],
  initialPrintOptions = [],
  initialPrintZones = [],
  printOptionsMigrationMissing = false,
  categoriesMigrationMissing = false,
  categoriesError = null,
  printZonesMigrationMissing = false,
  canViewCost,
  canManage,
}: {
  org: Organization;
  initialProducts: ProductRecord[];
  initialTotalCount?: number;
  initialUncategorizedCount?: number;
  initialCountsByCategory?: Record<string, number>;
  initialBrandsByCategory?: Record<string, Array<{ brand: string; count: number }>>;
  initialCategories?: ProductCategoryRecord[];
  initialStock?: WarehouseStockRecord[];
  initialPrintOptions?: PrintOptionRecord[];
  initialPrintZones?: PrintZoneRecord[];
  printOptionsMigrationMissing?: boolean;
  categoriesMigrationMissing?: boolean;
  categoriesError?: string | null;
  printZonesMigrationMissing?: boolean;
  canViewCost: boolean;
  canManage: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'products' | 'options'>('products');
  const [products, setProducts] = useState<ProductRecord[]>(initialProducts);
  const [totalCount, setTotalCount] = useState<number>(
    initialTotalCount ?? initialProducts.length
  );
  const [catalogTotalCount, setCatalogTotalCount] = useState<number>(
    initialTotalCount ?? initialProducts.length
  );
  const [viewMode, setViewMode] = useState<'folders' | 'list'>(
    categoriesMigrationMissing ? 'list' : 'folders'
  );
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 50;
  const [loadingPage, setLoadingPage] = useState(false);
  const [categories, setCategories] =
    useState<ProductCategoryRecord[]>(initialCategories);

  useEffect(() => {
    setProducts(initialProducts);
    setTotalCount(initialTotalCount ?? initialProducts.length);
    setCatalogTotalCount(initialTotalCount ?? initialProducts.length);
  }, [initialProducts, initialTotalCount]);

  useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);
  const [selectedFolder, setSelectedFolder] = useState<string>('all');

  const [printZones, setPrintZones] =
    useState<PrintZoneRecord[]>(initialPrintZones);
  const [zoneName, setZoneName] = useState('');
  const [zoneW, setZoneW] = useState('10');
  const [zoneH, setZoneH] = useState('10');
  const [savingZone, setSavingZone] = useState(false);

  const [printOptions, setPrintOptions] =
    useState<PrintOptionRecord[]>(initialPrintOptions);
  const [optName, setOptName] = useState('');
  const [optPrice, setOptPrice] = useState('150');
  const [optCost, setOptCost] = useState('50');
  const [savingOpt, setSavingOpt] = useState(false);

  const [dtfSettings, setDtfSettings] = useState<DtfRollSettings>({
    ...DEFAULT_DTF_SETTINGS,
    ...(org.dtf_settings || {}),
  });
  const [savingDtf, setSavingDtf] = useState(false);
  const [dtfSavedMsg, setDtfSavedMsg] = useState(false);

  const [search, setSearch] = useState('');

  async function fetchProductsPage(params: {
    q: string;
    categoryId: string;
    brand: string;
    page: number;
  }) {
    setLoadingPage(true);
    try {
      const qs = new URLSearchParams({
        orgId: org.id,
        q: params.q,
        categoryId: params.categoryId,
        brand: params.brand,
        page: String(params.page),
        limit: String(PAGE_SIZE),
      });
      const res = await fetch(`/api/products?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setProducts((json.items || []) as ProductRecord[]);
        setTotalCount(Number(json.totalCount ?? 0));
        setCurrentPage(Number(json.page ?? params.page));
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingPage(false);
    }
  }

  useEffect(() => {
    const q = search.trim();
    if (!q && viewMode !== 'list') {
      return;
    }
    const timer = setTimeout(() => {
      fetchProductsPage({
        q: search,
        categoryId: selectedFolder,
        brand: selectedBrand,
        page: 1,
      });
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, selectedFolder, selectedBrand, viewMode]);

  function openFolder(folderId: string) {
    setSelectedFolder(folderId);
    setSelectedBrand('all');
    setCurrentPage(1);
    setViewMode('list');
  }

  function backToFolders() {
    setSearch('');
    setSelectedFolder('all');
    setSelectedBrand('all');
    setCurrentPage(1);
    setViewMode('folders');
  }
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [salePrice, setSalePrice] = useState('0');
  const [costPrice, setCostPrice] = useState('0');
  const [unit, setUnit] = useState('шт');

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<ProductCategoryRecord | null>(null);
  const [savingCat, setSavingCat] = useState(false);

  const [dossierProduct, setDossierProduct] = useState<ProductRecord | null>(
    null
  );
  const [syncingB2b, setSyncingB2b] = useState(false);
  const [b2bSyncMsg, setB2bSyncMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  async function handleSyncFromB2B() {
    setSyncingB2b(true);
    setB2bSyncMsg(null);
    let page = 0;
    let totalImported = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;
    let totalFetched = 0;

    try {
      while (true) {
        setB2bSyncMsg({
          ok: true,
          text: `Синхронізація з B2B (партія ${page + 1})... Додано: ${totalImported}, оновлено: ${totalUpdated}`,
        });

        const res = await fetch('/api/integrations/b2b/sync-products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orgId: org.id, page, limit: 25 }),
        });
        const json = await res.json();
        if (!res.ok) {
          setB2bSyncMsg({
            ok: false,
            text: json.error || 'Не вдалося імпортувати товари з B2B сайту',
          });
          return;
        }

        totalImported += json.imported ?? 0;
        totalUpdated += json.updated ?? 0;
        totalSkipped += json.skipped ?? 0;
        totalFetched += json.total ?? 0;

        if (!json.hasMore || json.nextPage === null || json.nextPage === undefined) {
          break;
        }
        page = json.nextPage;
      }

      setB2bSyncMsg({
        ok: true,
        text: `Готово! З B2B оброблено ${totalFetched} позицій: додано ${totalImported}, оновлено ${totalUpdated}, без змін ${totalSkipped}.`,
      });
      await fetchProductsPage({
        q: search,
        categoryId: selectedFolder,
        brand: selectedBrand,
        page: 1,
      });
      router.refresh();
    } catch {
      setB2bSyncMsg({
        ok: false,
        text: 'Помилка мережі при синхронізації з B2B сайтом',
      });
    } finally {
      setSyncingB2b(false);
    }
  }

  const currencySymbol =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const categoryMap = useMemo(() => {
    const m = new Map<string, ProductCategoryRecord>();
    for (const c of categories) m.set(c.id, c);
    return m;
  }, [categories]);

  const stockByProduct = useMemo(() => {
    const m = new Map<string, WarehouseStockRecord[]>();
    for (const s of initialStock) {
      const list = m.get(s.product_id) || [];
      list.push(s);
      m.set(s.product_id, list);
    }
    return m;
  }, [initialStock]);

  function getTotalStock(productId: string) {
    const list = stockByProduct.get(productId) || [];
    return list.reduce((sum, s) => sum + (Number(s.quantity) || 0), 0);
  }

  function resolveProductCategory(p: ProductRecord): ProductCategoryRecord | null {
    return p.category_id ? categoryMap.get(p.category_id) || null : null;
  }

  const uncategorizedCount = products.filter(
    (p) => !resolveProductCategory(p)
  ).length;

  const filtered = products;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  function openCreate() {
    setEditingId(null);
    setName('');
    setSku('');
    setCategoryId(
      selectedFolder !== 'all' && selectedFolder !== 'uncategorized'
        ? selectedFolder
        : ''
    );
    setSalePrice('0');
    setCostPrice('0');
    setUnit('шт');
    setModalOpen(true);
  }

  function openEdit(p: ProductRecord) {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku || '');
    setCategoryId(p.category_id || '');
    setSalePrice(String(p.sale_price));
    setCostPrice(String(p.cost_price ?? 0));
    setUnit(p.unit || 'шт');
    setModalOpen(true);
  }

  async function postProductsApi(payload: Record<string, unknown>) {
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, data: json.data };
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const chosenCat = categoryId ? categoryMap.get(categoryId) || null : null;
    const res = await postProductsApi({
      action: 'save_product',
      orgId: org.id,
      ...(editingId ? { id: editingId } : {}),
      name: name.trim(),
      sku: sku.trim() || null,
      category: chosenCat ? chosenCat.name : null,
      categoryId: chosenCat ? chosenCat.id : null,
      categoriesMigrationMissing,
      salePrice: Number(salePrice) || 0,
      ...(canViewCost ? { costPrice: Number(costPrice) || 0 } : {}),
      unit: unit.trim() || 'шт',
    });

    if (res.ok && res.data) {
      if (editingId) {
        setProducts(
          products.map((p) =>
            p.id === editingId ? (res.data as ProductRecord) : p
          )
        );
      } else {
        setProducts([res.data as ProductRecord, ...products]);
      }
    }

    setSaving(false);
    setModalOpen(false);
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await postProductsApi({
      action: 'delete_product',
      orgId: org.id,
      id,
    });
    if (res.ok) {
      setProducts(products.filter((p) => p.id !== id));
      if (dossierProduct?.id === id) setDossierProduct(null);
      router.refresh();
    }
  }

  async function handleSeedCategories() {
    setSavingCat(true);
    const res = await postProductsApi({
      action: 'seed_categories',
      orgId: org.id,
      categories: DEFAULT_CATEGORY_PRESETS.map((c, idx) => ({
        name: c.name,
        branding_mode: c.branding_mode,
        position: categories.length + idx,
      })),
    });
    setSavingCat(false);
    if (res.ok && Array.isArray(res.data)) {
      setCategories([...categories, ...(res.data as ProductCategoryRecord[])]);
      router.refresh();
    }
  }

  async function handleDeleteCategory(id: string) {
    const res = await postProductsApi({
      action: 'delete_category',
      orgId: org.id,
      id,
    });
    if (res.ok) {
      setCategories(categories.filter((c) => c.id !== id));
      if (selectedFolder === id) setSelectedFolder('all');
      setCatModalOpen(false);
      router.refresh();
    }
  }

  async function handleAddPrintZone(e: React.FormEvent) {
    e.preventDefault();
    if (!zoneName.trim()) return;
    setSavingZone(true);
    const res = await postProductsApi({
      action: 'create_print_zone',
      orgId: org.id,
      name: zoneName.trim(),
      defaultWidthCm: Math.max(1, Number(zoneW) || 10),
      defaultHeightCm: Math.max(1, Number(zoneH) || 10),
      position: printZones.length,
    });
    setSavingZone(false);
    if (res.ok && res.data) {
      setPrintZones([...printZones, res.data as PrintZoneRecord]);
      setZoneName('');
      router.refresh();
    }
  }

  async function handleSeedZones() {
    setSavingZone(true);
    const res = await postProductsApi({
      action: 'seed_print_zones',
      orgId: org.id,
      zones: DEFAULT_ZONE_PRESETS.map((z, idx) => ({
        name: z.name,
        default_width_cm: z.default_width_cm,
        default_height_cm: z.default_height_cm,
        position: printZones.length + idx,
      })),
    });
    setSavingZone(false);
    if (res.ok && Array.isArray(res.data)) {
      setPrintZones([...printZones, ...(res.data as PrintZoneRecord[])]);
      router.refresh();
    }
  }

  async function handleDeletePrintZone(id: string) {
    const res = await postProductsApi({
      action: 'delete_print_zone',
      orgId: org.id,
      id,
    });
    if (res.ok) {
      setPrintZones(printZones.filter((z) => z.id !== id));
      router.refresh();
    }
  }

  async function handleAddPrintOption(e: React.FormEvent) {
    e.preventDefault();
    if (!optName.trim()) return;
    setSavingOpt(true);
    const res = await postProductsApi({
      action: 'create_print_option',
      orgId: org.id,
      name: optName.trim(),
      price: Number(optPrice) || 0,
      costPrice: canViewCost ? Number(optCost) || 0 : 0,
      position: printOptions.length,
    });
    setSavingOpt(false);
    if (res.ok && res.data) {
      setPrintOptions([...printOptions, res.data as PrintOptionRecord]);
      setOptName('');
      router.refresh();
    }
  }

  async function handleSeedPresets() {
    setSavingOpt(true);
    const res = await postProductsApi({
      action: 'seed_print_options',
      orgId: org.id,
      options: DEFAULT_PRINT_PRESETS.map((p, idx) => ({
        name: p.name,
        price: p.price,
        cost_price: p.cost_price,
        position: printOptions.length + idx,
      })),
    });
    setSavingOpt(false);
    if (res.ok && Array.isArray(res.data)) {
      setPrintOptions([...printOptions, ...(res.data as PrintOptionRecord[])]);
      router.refresh();
    }
  }

  async function handleDeletePrintOption(id: string) {
    const res = await postProductsApi({
      action: 'delete_print_option',
      orgId: org.id,
      id,
    });
    if (res.ok) {
      setPrintOptions(printOptions.filter((o) => o.id !== id));
      router.refresh();
    }
  }

  async function handleSaveDtfSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingDtf(true);
    setDtfSavedMsg(false);
    const res = await postProductsApi({
      action: 'save_dtf_settings',
      orgId: org.id,
      dtfSettings,
    });
    setSavingDtf(false);
    if (res.ok) {
      setDtfSavedMsg(true);
      setTimeout(() => setDtfSavedMsg(false), 2500);
      router.refresh();
    }
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-white/40';

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Номенклатура
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Категорії, товари, залишки та довідники брендування ({catalogTotalCount})
          </p>
        </div>

        {canManage && activeTab === 'products' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={syncingB2b}
              onClick={handleSyncFromB2B}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 shadow-2xs transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 sm:flex-none"
            >
              {syncingB2b ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Імпорт з B2B
            </button>
            {!categoriesMigrationMissing && (
              <button
                type="button"
                onClick={() => {
                  setEditingCategory(null);
                  setCatModalOpen(true);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 sm:flex-none"
              >
                <FolderPlus className="h-4 w-4" /> + Категорія
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 sm:flex-none"
              style={{ backgroundColor: org.primary_color }}
            >
              <Plus className="h-4 w-4" /> Додати позицію
            </button>
          </div>
        )}
      </div>

      {b2bSyncMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            b2bSyncMsg.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
          }`}
        >
          {b2bSyncMsg.text}
        </div>
      )}

      {/* Tabs: Products vs Print Options */}
      <div className="ios-glass flex gap-1 rounded-2xl p-1 sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition sm:flex-none ${
            activeTab === 'products'
              ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Товари / Заготовки ({catalogTotalCount})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('options')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition sm:flex-none ${
            activeTab === 'options'
              ? 'bg-white text-slate-900 shadow-2xs dark:bg-white/15 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Довідники брендування
        </button>
      </div>

      {activeTab === 'options' ? (
        <PrintOptionsTab
          primaryColor={org.primary_color}
          currencySymbol={currencySymbol}
          inputCls={inputCls}
          canManage={canManage}
          canViewCost={canViewCost}
          printOptionsMigrationMissing={printOptionsMigrationMissing}
          printZonesMigrationMissing={printZonesMigrationMissing}
          dtfSettings={dtfSettings}
          onChangeDtfSettings={setDtfSettings}
          onSaveDtfSettings={handleSaveDtfSettings}
          savingDtf={savingDtf}
          dtfSavedMsg={dtfSavedMsg}
          printZones={printZones}
          zoneName={zoneName}
          onChangeZoneName={setZoneName}
          zoneW={zoneW}
          onChangeZoneW={setZoneW}
          zoneH={zoneH}
          onChangeZoneH={setZoneH}
          savingZone={savingZone}
          onSeedZones={handleSeedZones}
          onAddPrintZone={handleAddPrintZone}
          onDeletePrintZone={handleDeletePrintZone}
          printOptions={printOptions}
          optName={optName}
          onChangeOptName={setOptName}
          optPrice={optPrice}
          onChangeOptPrice={setOptPrice}
          optCost={optCost}
          onChangeOptCost={setOptCost}
          savingOpt={savingOpt}
          onSeedPresets={handleSeedPresets}
          onAddPrintOption={handleAddPrintOption}
          onDeletePrintOption={handleDeletePrintOption}
        />
      ) : (
        <>
          {categoriesMigrationMissing && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              Виконай SQL-міграцію{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-500/20">
                0012_product_categories.sql
              </code>{' '}
              у Supabase → SQL Editor, щоб увімкнути папки категорій.
              {categoriesError && (
                <span className="mt-1 block font-mono text-xs opacity-80">
                  Деталі: {categoriesError}
                </span>
              )}
            </div>
          )}

          {/* Search + Category Dropdown Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {viewMode !== 'folders' && !categoriesMigrationMissing && (
              <button
                type="button"
                onClick={backToFolders}
                className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Папки
              </button>
            )}

            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  setCurrentPage(1);
                  if (val.trim()) {
                    setViewMode('list');
                  }
                }}
                placeholder="Пошук по всій базі (назва, колір, розмір, артикул)..."
                className="ios-glass w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/25 dark:text-white"
              />
            </div>

            {viewMode === 'list' && !categoriesMigrationMissing && (
              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-64 sm:flex-none">
                  <Folder className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    value={selectedFolder}
                    onChange={(e) => {
                      setSelectedFolder(e.target.value);
                      setSelectedBrand('all');
                      setCurrentPage(1);
                    }}
                    className="ios-glass w-full appearance-none rounded-2xl py-2.5 pl-10 pr-8 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/25 dark:text-white"
                  >
                    <option value="all">Усі категорії</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name} ({initialCountsByCategory[cat.id] ?? 0})
                      </option>
                    ))}
                    {initialUncategorizedCount > 0 && (
                      <option value="uncategorized">
                        Без папки ({initialUncategorizedCount})
                      </option>
                    )}
                  </select>
                </div>

                {canManage &&
                  selectedFolder !== 'all' &&
                  selectedFolder !== 'uncategorized' &&
                  categoryMap.has(selectedFolder) && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(categoryMap.get(selectedFolder) || null);
                        setCatModalOpen(true);
                      }}
                      title="Налаштувати обрану категорію"
                      className="ios-glass rounded-2xl p-2.5 text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  )}
              </div>
            )}

            {viewMode === 'list' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {loadingPage && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Знайдено: {totalCount}
              </span>
            )}
          </div>

          {/* FOLDER GRID VIEW */}
          {viewMode === 'folders' && !search.trim() && !categoriesMigrationMissing ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => openFolder('all')}
                className="ios-glass flex items-center justify-between rounded-[22px] p-4 text-left transition hover:scale-[1.01] hover:border-indigo-300"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: org.primary_color }}
                  >
                    <Package className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      Усі товари
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {catalogTotalCount} поз.
                    </p>
                  </div>
                </div>
              </button>

              {categories
                .slice()
                .sort(
                  (a, b) =>
                    (initialCountsByCategory[b.id] ?? 0) -
                    (initialCountsByCategory[a.id] ?? 0)
                )
                .map((cat) => {
                  const count = initialCountsByCategory[cat.id] ?? 0;
                  const meta =
                    BRANDING_MODE_META[cat.branding_mode] ||
                    BRANDING_MODE_META.none;
                  return (
                    <div
                      key={cat.id}
                      onClick={() => openFolder(cat.id)}
                      className="ios-glass group flex cursor-pointer items-center justify-between rounded-[22px] p-4 transition hover:scale-[1.01] hover:border-indigo-300"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300">
                          <Folder className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {cat.name}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {count} поз.
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeCls}`}
                            >
                              {meta.short}
                            </span>
                          </div>
                        </div>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCategory(cat);
                            setCatModalOpen(true);
                          }}
                          title="Налаштувати категорію"
                          className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100 dark:hover:bg-white/10"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}

              {initialUncategorizedCount > 0 && (
                <button
                  type="button"
                  onClick={() => openFolder('uncategorized')}
                  className="ios-glass flex items-center justify-between rounded-[22px] border-dashed p-4 text-left transition hover:scale-[1.01]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/10">
                      <Folder className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        Без папки
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {initialUncategorizedCount} поз.
                      </p>
                    </div>
                  </div>
                </button>
              )}
            </div>
          ) : (
            <>
              {selectedFolder !== 'all' &&
                selectedFolder !== 'uncategorized' &&
                (initialBrandsByCategory[selectedFolder]?.length || 0) > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBrand('all');
                        setCurrentPage(1);
                      }}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        selectedBrand === 'all'
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                      }`}
                    >
                      Усі бренди
                    </button>
                    {(initialBrandsByCategory[selectedFolder] || []).map((b) => (
                      <button
                        key={b.brand}
                        type="button"
                        onClick={() => {
                          setSelectedBrand(b.brand);
                          setCurrentPage(1);
                        }}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          selectedBrand === b.brand
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                        }`}
                      >
                        {b.brand}{' '}
                        <span className="opacity-70">({b.count})</span>
                      </button>
                    ))}
                  </div>
                )}

          {/* MOBILE CARDS */}
          <div className="space-y-3 md:hidden">
            {filtered.length === 0 ? (
              <div className="ios-glass rounded-[26px] p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
                Позицій у цій папці поки немає.
              </div>
            ) : (
              filtered.map((p) => {
                const margin =
                  canViewCost && p.cost_price !== undefined
                    ? Number(p.sale_price) - Number(p.cost_price)
                    : 0;
                const cat = resolveProductCategory(p);
                const stock = getTotalStock(p.id);
                return (
                  <div
                    key={p.id}
                    onClick={() => setDossierProduct(p)}
                    className="ios-glass cursor-pointer rounded-[26px] p-4 transition active:scale-[0.99]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          {p.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                          {p.sku && <span className="font-mono">{p.sku}</span>}
                          {cat ? (
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                                BRANDING_MODE_META[cat.branding_mode].badgeCls
                              }`}
                            >
                              {cat.name}
                            </span>
                          ) : (
                            <span>Без папки</span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                            <Warehouse className="h-2.5 w-2.5" /> {stock} {p.unit}
                          </span>
                        </div>
                      </div>
                      {canManage && (
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="rounded-lg p-2 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm dark:border-white/10">
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        {Number(p.sale_price).toFixed(2)} {currencySymbol} /{' '}
                        {p.unit}
                      </span>
                      {canViewCost && (
                        <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                          Маржа: +{margin.toFixed(0)} {currencySymbol}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* DESKTOP TABLE */}
          <div className="ios-glass hidden overflow-hidden rounded-[26px] md:block">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Позицій у цій папці поки немає. Додайте товар або оберіть іншу папку.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">Назва / Артикул</th>
                      <th className="px-5 py-3.5">Папка / Брендування</th>
                      <th className="px-5 py-3.5">Залишок</th>
                      <th className="px-5 py-3.5">Ціна продажу</th>
                      {canViewCost && <th className="px-5 py-3.5">Собівартість</th>}
                      {canViewCost && <th className="px-5 py-3.5">Маржа</th>}
                      <th className="px-5 py-3.5 text-right">Дії</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {filtered.map((p) => {
                      const margin =
                        canViewCost && p.cost_price !== undefined
                          ? Number(p.sale_price) - Number(p.cost_price)
                          : 0;
                      const cat = resolveProductCategory(p);
                      const stock = getTotalStock(p.id);
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setDossierProduct(p)}
                          className="cursor-pointer transition hover:bg-slate-50/80 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {p.name}
                            </p>
                            {p.sku && (
                              <p className="font-mono text-xs text-slate-400">
                                {p.sku}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            {cat ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                  {cat.name}
                                </span>
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                                    BRANDING_MODE_META[cat.branding_mode]
                                      .badgeCls
                                  }`}
                                >
                                  {BRANDING_MODE_META[cat.branding_mode].short}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums ${
                                stock > 0
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                              }`}
                            >
                              {stock} {p.unit}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-900 dark:text-white">
                            {Number(p.sale_price).toFixed(2)} {currencySymbol} /{' '}
                            {p.unit}
                          </td>
                          {canViewCost && (
                            <td className="px-5 py-3.5 tabular-nums text-slate-600 dark:text-slate-400">
                              {Number(p.cost_price ?? 0).toFixed(2)}{' '}
                              {currencySymbol}
                            </td>
                          )}
                          {canViewCost && (
                            <td className="px-5 py-3.5 font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                              +{margin.toFixed(2)} {currencySymbol}
                            </td>
                          )}
                          <td
                            className="px-5 py-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {canManage && (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEdit(p)}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(p.id)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Сторінка {currentPage} з {totalPages} (всього {totalCount})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1 || loadingPage}
                  onClick={() =>
                    fetchProductsPage({
                      q: search,
                      categoryId: selectedFolder,
                      brand: selectedBrand,
                      page: currentPage - 1,
                    })
                  }
                  className="ios-glass rounded-xl px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  Назад
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages || loadingPage}
                  onClick={() =>
                    fetchProductsPage({
                      q: search,
                      categoryId: selectedFolder,
                      brand: selectedBrand,
                      page: currentPage + 1,
                    })
                  }
                  className="ios-glass rounded-xl px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  Далі
                </button>
              </div>
            </div>
          )}
            </>
          )}

          {dossierProduct && (
            <ProductDossierDrawer
              key={dossierProduct.id}
              product={dossierProduct}
              categories={categories}
              stockRows={stockByProduct.get(dossierProduct.id) || []}
              categoriesMigrationMissing={categoriesMigrationMissing}
              canViewCost={canViewCost}
              canManage={canManage}
              currencySymbol={currencySymbol}
              primaryColor={org.primary_color}
              onClose={() => setDossierProduct(null)}
              onSaved={(updated) => {
                setProducts(
                  products.map((p) => (p.id === updated.id ? updated : p))
                );
                setDossierProduct(updated);
                router.refresh();
              }}
              onDeleted={handleDelete}
            />
          )}

          {catModalOpen && (
            <CategoryModal
              key={editingCategory?.id || 'new-cat'}
              orgId={org.id}
              category={editingCategory}
              nextPosition={categories.length}
              primaryColor={org.primary_color}
              onClose={() => setCatModalOpen(false)}
              onSaved={(saved, isEdit) => {
                setCategories(
                  isEdit
                    ? categories.map((c) => (c.id === saved.id ? saved : c))
                    : [...categories, saved]
                );
                setCatModalOpen(false);
                router.refresh();
              }}
              onDeleted={handleDeleteCategory}
            />
          )}

          <ProductFormModal
            open={modalOpen}
            editingId={editingId}
            onClose={() => setModalOpen(false)}
            onSubmit={handleSave}
            inputCls={inputCls}
            primaryColor={org.primary_color}
            currencySymbol={currencySymbol}
            name={name}
            onChangeName={setName}
            sku={sku}
            onChangeSku={setSku}
            categoryId={categoryId}
            onChangeCategoryId={setCategoryId}
            categoriesMigrationMissing={categoriesMigrationMissing}
            categories={categories}
            brandingModeMeta={BRANDING_MODE_META}
            salePrice={salePrice}
            onChangeSalePrice={setSalePrice}
            canViewCost={canViewCost}
            costPrice={costPrice}
            onChangeCostPrice={setCostPrice}
            unit={unit}
            onChangeUnit={setUnit}
            saving={saving}
          />
        </>
      )}
    </div>
  );
}
