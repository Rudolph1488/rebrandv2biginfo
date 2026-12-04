'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { compressMockupToWebp } from '@/lib/compressImage';
import { calculateDtfNesting } from '@/lib/dtfCalculator';
import type {
  BrandingMethod,
  BrandingMode,
  ClientRecord,
  OrderRecord,
  OrderStatus,
  Organization,
  PrintOptionRecord,
  PrintZoneRecord,
  ProductCategoryRecord,
  ProductRecord,
} from '@/types/crm';
import {
  Kanban,
  List,
  Plus,
  X,
  Loader2,
  Trash2,
  Truck,
  User,
  Search,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  ImagePlus,
  ArrowRight,
  Check,
} from 'lucide-react';

interface DtfZoneItem {
  printZoneId: string | null;
  zone: string;
  widthCm: number;
  heightCm: number;
}

const FALLBACK_PRINT_ZONES = [
  'Серце',
  'Груди',
  'Спина А4',
  'Спина А3',
  'Плече / Рукав',
  'Капюшон',
];

interface DraftItem {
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

function emptyDraftItem(firstZone?: PrintZoneRecord): DraftItem {
  return {
    productId: '',
    name: '',
    qty: 1,
    basePrice: 0,
    baseCost: 0,
    unitPrice: 0,
    unitCost: 0,
    brandingMode: 'none',
    apparelMethod: 'dtf',
    selectedOptionIds: [],
    dtfZones: [],
    draftZoneId: firstZone?.id || '',
    draftZone: firstZone?.name || 'Серце',
    draftW: firstZone ? Number(firstZone.default_width_cm) : 10,
    draftH: firstZone ? Number(firstZone.default_height_cm) : 10,
    color: '',
    size: '',
    mockupUrl: '',
  };
}

export default function OrdersClient({
  org,
  statuses,
  initialOrders,
  totalCount,
  currentPage,
  pageSize,
  initialSearch,
  initialView = 'kanban',
  clients,
  products,
  productCategories = [],
  printOptions = [],
  printZones = [],
  warehouses,
  canViewCost,
  openNew = false,
  prefillClientId = '',
}: {
  org: Organization;
  statuses: OrderStatus[];
  initialOrders: OrderRecord[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  initialSearch: string;
  initialView?: 'kanban' | 'list';
  clients: ClientRecord[];
  products: ProductRecord[];
  productCategories?: ProductCategoryRecord[];
  printOptions?: PrintOptionRecord[];
  printZones?: PrintZoneRecord[];
  enterpriseBrandingReady?: boolean;
  warehouses: Array<{ id: string; name: string; is_default: boolean }>;
  canViewCost: boolean;
  openNew?: boolean;
  prefillClientId?: string;
}) {
  const router = useRouter();
  const [localOrders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [searchResults, setSearchResults] = useState<OrderRecord[] | null>(null);
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>(initialView);
  const [search, setSearch] = useState(initialSearch);
  const [mobileStageId, setMobileStageId] = useState<string>(
    statuses[0]?.id || 'all'
  );
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [finalVisibleCount, setFinalVisibleCount] = useState(5);
  const [searching, setSearching] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    order: OrderRecord;
    targetStage: OrderStatus;
  } | null>(null);
  const [modalDeadline, setModalDeadline] = useState('');
  const [movingStage, setMovingStage] = useState(false);

  const orders = search.trim() && searchResults ? searchResults : localOrders;

  useEffect(() => {
    const q = search.trim();
    if (!q) return;

    const timer = setTimeout(async () => {
      setSearching(true);
      const supabase = createClient();

      const { data: matchedClients } = await supabase
        .from('clients')
        .select('id')
        .eq('org_id', org.id)
        .or(`contact_person.ilike.%${q}%,phone.ilike.%${q}%`)
        .limit(30);

      const clientIds = (matchedClients || []).map((c) => c.id);
      const numQ = Number(q.replace('#', ''));
      const orParts = [
        `ttn.ilike.%${q}%`,
        `delivery_city.ilike.%${q}%`,
        `source_name.ilike.%${q}%`,
      ];
      if (!Number.isNaN(numQ) && Number.isInteger(numQ) && numQ > 0) {
        orParts.push(`order_number.eq.${numQ}`);
      }
      if (clientIds.length > 0) {
        orParts.push(`client_id.in.(${clientIds.join(',')})`);
      }

      const { data } = await supabase
        .from('orders')
        .select(
          'id, org_id, order_number, status_id, client_id, warehouse_id, stock_deducted, source_name, total_amount, total_cost, ttn, delivery_city, delivery_warehouse, notes, deadline, production_status, created_at, client:clients(id, contact_person, phone), order_items(id, name, qty, attributes)'
        )
        .eq('org_id', org.id)
        .or(orParts.join(','))
        .order('created_at', { ascending: false })
        .limit(50);

      if (data) {
        const normalized = data.map((o) => ({
          ...o,
          total_cost: canViewCost ? o.total_cost : undefined,
          client: Array.isArray(o.client) ? o.client[0] : o.client,
        })) as unknown as OrderRecord[];
        setSearchResults(normalized);
      }
      setSearching(false);
    }, 200);

    return () => clearTimeout(timer);
  }, [search, org.id, canViewCost]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function goToPage(p: number) {
    const params = new URLSearchParams();
    if (initialSearch) params.set('q', initialSearch);
    params.set('view', viewMode);
    params.set('page', String(p));
    router.push(`/w/${org.slug}/orders?${params.toString()}`);
  }

  const prefilledClient = clients.find((c) => c.id === prefillClientId) || null;
  const [modalOpen, setModalOpen] = useState(openNew);
  const [saving, setSaving] = useState(false);
  const [clientId, setClientId] = useState(prefillClientId);
  const [selectedClient, setSelectedClient] = useState<ClientRecord | null>(
    prefilledClient
  );
  const [clientQuery, setClientQuery] = useState('');
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [clientSearchResults, setClientSearchResults] = useState<
    ClientRecord[] | null
  >(null);
  const [clientSearching, setClientSearching] = useState(false);
  const [creatingClientOpen, setCreatingClientOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientCompany, setNewClientCompany] = useState('');
  const [savingNewClient, setSavingNewClient] = useState(false);

  const [activeItemIdx, setActiveItemIdx] = useState<number | null>(null);
  const [productSearchResults, setProductSearchResults] = useState<
    ProductRecord[] | null
  >(null);
  const [statusId, setStatusId] = useState(statuses[0]?.id || '');
  const [warehouseId, setWarehouseId] = useState(
    warehouses.find((w) => w.is_default)?.id || warehouses[0]?.id || ''
  );
  const [deliveryCity, setDeliveryCity] = useState(
    prefilledClient?.np_city_name || ''
  );
  const [deliveryWarehouse, setDeliveryWarehouse] = useState(
    prefilledClient?.np_warehouse_name || ''
  );
  const [ttn, setTtn] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([
    emptyDraftItem(printZones[0]),
  ]);
  const [uploadingMockupIdx, setUploadingMockupIdx] = useState<number | null>(
    null
  );

  const currencySymbol =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const clientOptions =
    clientQuery.trim() && clientSearchResults
      ? clientSearchResults
      : clients.slice(0, 12);

  useEffect(() => {
    const q = clientQuery.trim();
    if (!q) return;

    const timer = setTimeout(async () => {
      setClientSearching(true);
      const supabase = createClient();
      const { data } = await supabase
        .from('clients')
        .select(
          'id, org_id, contact_person, company_name, phone, email, telegram_username, np_city_name, np_warehouse_name, notes, created_at'
        )
        .eq('org_id', org.id)
        .or(`contact_person.ilike.%${q}%,phone.ilike.%${q}%,company_name.ilike.%${q}%`)
        .limit(15);
      setClientSearchResults((data || []) as ClientRecord[]);
      setClientSearching(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [clientQuery, org.id]);

  const activeItemQuery =
    activeItemIdx !== null ? (items[activeItemIdx]?.name || '').trim() : '';

  const productOptions =
    activeItemQuery.length >= 2 && productSearchResults
      ? productSearchResults
      : activeItemQuery
        ? products
          .filter(
            (p) =>
              p.name.toLowerCase().includes(activeItemQuery.toLowerCase()) ||
              (p.sku || '').toLowerCase().includes(activeItemQuery.toLowerCase())
          )
          .slice(0, 15)
        : products.slice(0, 15);

  useEffect(() => {
    if (activeItemIdx === null) return;
    const q = activeItemQuery;
    if (q.length < 2) return;

    const timer = setTimeout(async () => {
      const supabase = createClient();
      const prodCols = [
        'id',
        'org_id',
        'name',
        'sku',
        'category',
        ...(productCategories.length > 0 ? ['category_id'] : []),
        'sale_price',
        ...(canViewCost ? ['cost_price'] : []),
        'unit',
        'is_active',
        'created_at',
      ].join(', ');
      const { data } = await supabase
        .from('products')
        .select(prodCols)
        .eq('org_id', org.id)
        .eq('is_active', true)
        .or(`name.ilike.%${q}%,sku.ilike.%${q}%`)
        .limit(15);
      if (data) setProductSearchResults(data as unknown as ProductRecord[]);
    }, 180);
    return () => clearTimeout(timer);
  }, [activeItemIdx, activeItemQuery, org.id, canViewCost, productCategories.length]);

  function handleSelectClientObj(found: ClientRecord) {
    setClientId(found.id);
    setSelectedClient(found);
    setClientQuery('');
    setClientDropdownOpen(false);
    setCreatingClientOpen(false);
    if (found.np_city_name) setDeliveryCity(found.np_city_name);
    if (found.np_warehouse_name) setDeliveryWarehouse(found.np_warehouse_name);
  }

  function openInlineClientCreate() {
    const q = clientQuery.trim();
    const looksLikePhone = /^[\d+\s()-]{5,}$/.test(q);
    setNewClientPhone(looksLikePhone ? q : '');
    setNewClientName(looksLikePhone ? '' : q);
    setNewClientCompany('');
    setCreatingClientOpen(true);
    setClientDropdownOpen(false);
  }

  async function handleCreateInlineClient() {
    if (!newClientName.trim() && !newClientCompany.trim()) return;
    setSavingNewClient(true);
    const supabase = createClient();
    const { data: created, error } = await supabase
      .from('clients')
      .insert({
        org_id: org.id,
        contact_person: newClientName.trim() || newClientCompany.trim(),
        company_name: newClientCompany.trim() || null,
        phone: newClientPhone.trim() || null,
      })
      .select(
        'id, org_id, contact_person, company_name, phone, email, telegram_username, np_city_name, np_warehouse_name, notes, created_at'
      )
      .single();
    setSavingNewClient(false);
    if (!error && created) {
      handleSelectClientObj(created as ClientRecord);
    }
  }

  function recalcItemWithOptions(
    item: DraftItem,
    optionIds: string[],
    zones: DtfZoneItem[] = item.dtfZones,
    qtyOverride?: number
  ): DraftItem {
    const qty = Math.max(1, Number(qtyOverride ?? item.qty) || 1);
    const useDtf =
      item.brandingMode === 'apparel' && item.apparelMethod === 'dtf';
    const useOptions = item.brandingMode === 'apparel';

    const chosen = useOptions
      ? printOptions.filter((o) => optionIds.includes(o.id))
      : [];
    const optPrice = chosen.reduce((s, o) => s + (Number(o.price) || 0), 0);
    const optCost = chosen.reduce((s, o) => s + (Number(o.cost_price) || 0), 0);

    let dtfCostPerUnit = 0;
    let dtfRecPricePerUnit = 0;
    if (useDtf) {
      for (const z of zones) {
        const calc = calculateDtfNesting({
          widthCm: z.widthCm,
          heightCm: z.heightCm,
          qty,
          settings: org.dtf_settings,
        });
        dtfCostPerUnit += calc.costPerUnit;
        dtfRecPricePerUnit += calc.recommendedPricePerUnit;
      }
    }

    return {
      ...item,
      qty,
      selectedOptionIds: optionIds,
      dtfZones: zones,
      unitPrice: Number(
        (item.basePrice + optPrice + dtfRecPricePerUnit).toFixed(2)
      ),
      unitCost: Number((item.baseCost + optCost + dtfCostPerUnit).toFixed(2)),
    };
  }

  function resolveBrandingMode(prod: ProductRecord): BrandingMode {
    if (!prod.category_id) return 'none';
    const cat = productCategories.find((c) => c.id === prod.category_id);
    return cat ? cat.branding_mode : 'none';
  }

  function handleAddDtfZone(idx: number) {
    const next = [...items];
    const curr = next[idx];
    const matchedZone = curr.draftZoneId
      ? printZones.find((z) => z.id === curr.draftZoneId)
      : printZones[0];
    const zone: DtfZoneItem = {
      printZoneId: matchedZone?.id || null,
      zone: matchedZone?.name || curr.draftZone || 'Серце',
      widthCm: Math.max(1, Number(curr.draftW) || 10),
      heightCm: Math.max(1, Number(curr.draftH) || 10),
    };
    next[idx] = recalcItemWithOptions(curr, curr.selectedOptionIds, [
      ...curr.dtfZones,
      zone,
    ]);
    setItems(next);
  }

  function handleRemoveDtfZone(idx: number, zIdx: number) {
    const next = [...items];
    const curr = next[idx];
    next[idx] = recalcItemWithOptions(
      curr,
      curr.selectedOptionIds,
      curr.dtfZones.filter((_, i) => i !== zIdx)
    );
    setItems(next);
  }

  function handleProductPick(idx: number, prod: ProductRecord) {
    const next = [...items];
    const basePrice = Number(prod.sale_price) || 0;
    const baseCost = Number(prod.cost_price ?? 0) || 0;
    const mode = resolveBrandingMode(prod);
    const prev = next[idx];
    const keepApparel = mode === 'apparel';
    next[idx] = recalcItemWithOptions(
      {
        ...prev,
        productId: prod.id,
        name: prod.name,
        basePrice,
        baseCost,
        brandingMode: mode,
        apparelMethod: keepApparel ? prev.apparelMethod : 'dtf',
      },
      keepApparel ? prev.selectedOptionIds : [],
      keepApparel ? prev.dtfZones : []
    );
    setItems(next);
    setActiveItemIdx(null);
  }

  function handleApparelMethodChange(
    idx: number,
    method: 'dtf' | 'embroidery'
  ) {
    const next = [...items];
    const curr = next[idx];
    next[idx] = recalcItemWithOptions(
      { ...curr, apparelMethod: method },
      curr.selectedOptionIds,
      curr.dtfZones
    );
    setItems(next);
  }

  function togglePrintOption(idx: number, optId: string) {
    const next = [...items];
    const curr = next[idx];
    const exists = curr.selectedOptionIds.includes(optId);
    const updatedIds = exists
      ? curr.selectedOptionIds.filter((id) => id !== optId)
      : [...curr.selectedOptionIds, optId];
    next[idx] = recalcItemWithOptions(curr, updatedIds);
    setItems(next);
  }

  async function handleMockupUpload(idx: number, file: File) {
    setUploadingMockupIdx(idx);
    try {
      const compressed = await compressMockupToWebp(file);
      const fd = new FormData();
      fd.append('orgId', org.id);
      fd.append('file', compressed);
      const res = await fetch('/api/orders/mockup', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        const next = [...items];
        next[idx] = { ...next[idx], mockupUrl: data.url };
        setItems(next);
      }
    } finally {
      setUploadingMockupIdx(null);
    }
  }

  const totalAmount = items.reduce(
    (sum, i) => sum + (Number(i.qty) || 0) * (Number(i.unitPrice) || 0),
    0
  );
  const totalCost = items.reduce(
    (sum, i) => sum + (Number(i.qty) || 0) * (Number(i.unitCost) || 0),
    0
  );
  const totalBaseCost = items.reduce(
    (sum, i) => sum + (Number(i.qty) || 0) * (Number(i.baseCost) || 0),
    0
  );
  const totalPrintCost = Math.max(0, totalCost - totalBaseCost);
  const totalMargin = totalAmount - totalCost;
  const totalMarginPct =
    totalAmount > 0 ? Math.round((totalMargin / totalAmount) * 100) : 0;

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusError(null);

    const validItems = items.filter((i) => i.name.trim());
    const itemsPayload = validItems.map((i) => {
      const attrs: Record<string, string> = {};
      if (i.color.trim()) attrs['Колір'] = i.color.trim();
      if (i.size.trim()) attrs['Розмір'] = i.size.trim();
      const method: BrandingMethod =
        i.brandingMode === 'apparel'
          ? i.apparelMethod
          : i.brandingMode === 'sublimation'
            ? 'sublimation'
            : 'none';
      if (method === 'dtf') attrs['Спосіб'] = 'DTF-друк';
      else if (method === 'embroidery') attrs['Спосіб'] = 'Вишивка';
      else if (method === 'sublimation') attrs['Спосіб'] = 'Сублімація';

      const chosenNames =
        i.brandingMode === 'apparel'
          ? printOptions
            .filter((o) => i.selectedOptionIds.includes(o.id))
            .map((o) => o.name)
          : [];
      const dtfNames =
        method === 'dtf'
          ? i.dtfZones.map((z) => `${z.zone} (${z.widthCm}×${z.heightCm} см)`)
          : [];
      const allPrint = [...dtfNames, ...chosenNames];
      if (allPrint.length > 0) {
        attrs['Нанесення'] = allPrint.join(', ');
      }
      if (i.mockupUrl.trim()) attrs['Макет'] = i.mockupUrl.trim();

      const qty = Math.max(1, Number(i.qty) || 1);
      const brandings: Array<Record<string, unknown>> = [];

      if (i.brandingMode === 'apparel' && i.apparelMethod === 'dtf') {
        for (const z of i.dtfZones) {
          const calc = calculateDtfNesting({
            widthCm: z.widthCm,
            heightCm: z.heightCm,
            qty,
            settings: org.dtf_settings,
          });
          brandings.push({
            method: 'dtf',
            print_zone_id: z.printZoneId,
            print_option_id: null,
            zone_name: z.zone,
            width_cm: z.widthCm,
            height_cm: z.heightCm,
            roll_meters: calc.meters,
            film_cost_total: calc.filmCostTotal,
            press_cost_total: Number((calc.pressCostPerUnit * qty).toFixed(2)),
            unit_cost: calc.costPerUnit,
            unit_price: calc.recommendedPricePerUnit,
          });
        }
      }

      if (i.brandingMode === 'apparel') {
        for (const optId of i.selectedOptionIds) {
          const opt = printOptions.find((o) => o.id === optId);
          if (!opt) continue;
          brandings.push({
            method: i.apparelMethod === 'embroidery' ? 'embroidery' : 'dtf',
            print_zone_id: null,
            print_option_id: opt.id,
            zone_name: opt.name,
            unit_cost: Number(opt.cost_price) || 0,
            unit_price: Number(opt.price) || 0,
          });
        }
      }

      if (i.brandingMode === 'sublimation') {
        brandings.push({
          method: 'sublimation',
          print_zone_id: null,
          print_option_id: null,
          zone_name: 'Сублімація (макет)',
          unit_cost: i.baseCost,
          unit_price: i.basePrice,
        });
      }

      return {
        product_id: i.productId || null,
        name: i.name.trim(),
        qty,
        unit_price: Number(i.unitPrice) || 0,
        unit_cost: Number(i.unitCost) || 0,
        attributes: attrs,
        branding_method: method,
        mockup_url: i.mockupUrl.trim() || null,
        brandings,
      };
    });

    const createRes = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        statusId: statusId || statuses[0]?.id || null,
        clientId: clientId || null,
        warehouseId: warehouseId || null,
        sourceName: 'CRM',
        totalAmount,
        totalCost,
        ttn: ttn.trim() || null,
        deliveryCity: deliveryCity.trim() || null,
        deliveryWarehouse: deliveryWarehouse.trim() || null,
        notes: notes.trim() || null,
        items: itemsPayload,
      }),
    });

    const createData = await createRes.json();
    const createdOrder = createRes.ok ? createData.order : null;
    if (!createRes.ok) {
      setStatusError(createData.error || 'Не вдалося створити замовлення');
    }

    if (createdOrder) {
      // Check auto-deduct if initial status matches warehouse rule
      let finalDeducted = false;
      if (warehouseId && statusId) {
        const res = await fetch('/api/orders/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orgId: org.id,
            orderId: createdOrder.id,
            newStatusId: statusId,
          }),
        });
        const stData = await res.json();
        if (!res.ok) {
          setStatusError(stData.error || null);
        } else {
          finalDeducted = Boolean(stData.stockDeducted);
        }
      }

      const normalized = {
        ...createdOrder,
        stock_deducted: finalDeducted,
        client: Array.isArray(createdOrder.client)
          ? createdOrder.client[0]
          : createdOrder.client,
      } as unknown as OrderRecord;

      setOrders([normalized, ...orders]);
      setModalOpen(false);
      setClientId('');
      setTtn('');
      setNotes('');
      setItems([emptyDraftItem(printZones[0])]);
      router.refresh();
    }

    setSaving(false);
  }

  function requestMoveOrder(orderId: string, newStatusId: string) {
    const ord = orders.find((o) => o.id === orderId);
    const targetStage = statuses.find((s) => s.id === newStatusId);
    if (!ord || !targetStage || ord.status_id === newStatusId) return;
    setModalDeadline(ord.deadline || '');
    setPendingMove({ order: ord, targetStage });
  }

  async function moveOrderStatus(
    orderId: string,
    newStatusId: string,
    deadlineOverride?: string | null
  ) {
    setStatusError(null);
    setMovingStage(true);
    const prevOrders = orders;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
            ...o,
            status_id: newStatusId,
            deadline: deadlineOverride ?? o.deadline,
          }
          : o
      )
    );

    const res = await fetch('/api/orders/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        orderId,
        newStatusId,
        deadline: deadlineOverride || undefined,
      }),
    });

    const data = await res.json();
    setMovingStage(false);
    if (!res.ok) {
      setStatusError(data.error || 'Помилка зміни етапу');
      setOrders(prevOrders);
      return;
    }

    setPendingMove(null);
    if (data.stockDeducted) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, stock_deducted: true } : o
        )
      );
    }
    router.refresh();
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-white/40';

  const mobileStageOrders =
    mobileStageId === 'all'
      ? orders
      : orders.filter((o) => o.status_id === mobileStageId);

  return (
    <div className="mx-auto w-full min-w-0 space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Замовлення
          </h1>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Усього: <strong className="font-mono text-slate-900 dark:text-white">{totalCount.toLocaleString('uk-UA')}</strong> · показано {orders.length} на сторінці
          </p>
        </div>

        <div className="flex items-center justify-between gap-2.5 sm:justify-end">
          <div className="ios-glass hidden rounded-2xl p-1 md:flex">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${viewMode === 'kanban'
                ? 'bg-slate-900 text-white shadow-xs dark:bg-white/15'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Канбан
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${viewMode === 'list'
                ? 'bg-slate-900 text-white shadow-xs dark:bg-white/15'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
            >
              <List className="h-3.5 w-3.5" /> Список
            </button>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98] sm:w-auto"
            style={{
              backgroundColor: org.primary_color,
              boxShadow: `0 8px 20px -6px ${org.primary_color}88`,
            }}
          >
            <Plus className="h-4 w-4" /> Нове замовлення
          </button>
        </div>
      </div>

      {statusError && (
        <div className="flex items-center justify-between rounded-2xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-xs font-semibold text-red-700 backdrop-blur-md dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
          <span>{statusError}</span>
          <button type="button" onClick={() => setStatusError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Real-time Search Bar */}
      <div className="relative max-w-lg">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Миттєвий пошук (№ замовлення, ПІБ, телефон, ТТН)..."
          className="ios-glass w-full rounded-2xl py-3 pl-10 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500/25 dark:text-white"
        />
        {searching && (
          <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />
        )}
        {!searching && search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-900/5 hover:text-slate-600 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* MOBILE STAGE PILL FILTER + CARD LIST */}
      <div className="space-y-4 md:hidden">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setMobileStageId('all')}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition ${mobileStageId === 'all'
              ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
              : 'ios-glass text-slate-700 dark:text-slate-200'
              }`}
          >
            Усі ({orders.length})
          </button>
          {statuses.map((st) => {
            const count = orders.filter((o) => o.status_id === st.id).length;
            const active = mobileStageId === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setMobileStageId(st.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${active
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                  : 'ios-glass text-slate-700 dark:text-slate-200'
                  }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: st.color }}
                />
                {st.name} ({count})
              </button>
            );
          })}
        </div>

        {mobileStageOrders.length === 0 ? (
          <div className="ios-glass rounded-[26px] p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            На цьому етапі замовлень немає.
          </div>
        ) : (
          <div className="space-y-3">
            {mobileStageOrders.map((ord) => {
              const st = statuses.find((s) => s.id === ord.status_id);
              const clientName = ord.client?.contact_person || 'Без клієнта';
              const margin =
                Number(ord.total_amount) - Number(ord.total_cost || 0);
              return (
                <div
                  key={ord.id}
                  onClick={() => router.push(`/w/${org.slug}/orders/${ord.id}`)}
                  className="ios-glass cursor-pointer rounded-[26px] p-4 transition active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-slate-900/[0.06] px-2 py-1 font-mono text-xs font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                        #{ord.order_number}
                      </span>
                      <span className="text-[11px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                        {new Date(ord.created_at).toLocaleString('uk-UA', {
                          timeZone: 'Europe/Kyiv',
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <select
                      value={ord.status_id || ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => requestMoveOrder(ord.id, e.target.value)}
                      style={
                        st
                          ? {
                              backgroundColor: `${st.color}18`,
                              color: st.color,
                              borderColor: `${st.color}40`,
                            }
                          : undefined
                      }
                      className="max-w-[148px] truncate rounded-full border px-3 py-1 text-xs font-bold outline-none dark:bg-[#131722]"
                    >
                      {statuses.map((s) => (
                        <option
                          key={s.id}
                          value={s.id}
                          className="bg-white text-slate-900 dark:bg-[#131722] dark:text-white"
                        >
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-3 flex items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white shadow-2xs"
                      style={{
                        backgroundColor: st?.color || org.primary_color,
                      }}
                    >
                      {clientName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {clientName}
                      </p>
                      {(ord.delivery_city || ord.ttn) && (
                        <p className="flex items-center gap-1 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <Truck className="h-3 w-3 shrink-0 text-indigo-500" />
                          <span className="truncate">
                            {ord.ttn
                              ? `${ord.ttn}${ord.delivery_city ? ` · ${ord.delivery_city}` : ''}`
                              : ord.delivery_city}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {ord.order_items && ord.order_items.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-2xl border border-white/60 bg-white/55 p-3 text-xs backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
                      {ord.order_items.slice(0, 3).map((item) => {
                        const attrText = item.attributes
                          ? Object.entries(item.attributes)
                              .filter(
                                ([k, v]) =>
                                  k !== 'Артикул' &&
                                  k !== 'Макет' &&
                                  k !== 'Макети' &&
                                  String(v).trim() !== ''
                              )
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' • ')
                          : '';
                        return (
                          <div key={item.id} className="leading-snug">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {item.name}
                              </span>
                              <span className="shrink-0 rounded-md bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-900 dark:bg-white/10 dark:text-white">
                                ×{item.qty}
                              </span>
                            </div>
                            {attrText && (
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {attrText}
                              </p>
                            )}
                          </div>
                        );
                      })}
                      {ord.order_items.length > 3 && (
                        <p className="text-[11px] font-semibold text-slate-400">
                          +{ord.order_items.length - 3} позиц.
                        </p>
                      )}
                    </div>
                  )}

                  {ord.deadline && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900/[0.05] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                        <CalendarDays className="h-3 w-3" />
                        {ord.deadline.split('-').reverse().join('.')}
                      </span>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${ord.production_status === 'done'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : ord.production_status === 'in_progress'
                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                      >
                        {ord.production_status === 'done'
                          ? 'Вироблено ✓'
                          : ord.production_status === 'in_progress'
                            ? 'У виробництві'
                            : 'Черга вир.'}
                      </span>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-slate-900/[0.06] pt-2.5 dark:border-white/10">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {Number(ord.total_amount).toLocaleString('uk-UA', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 2,
                        })}{' '}
                        {currencySymbol}
                      </span>
                      {canViewCost && ord.total_cost !== undefined && (
                        <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                          +{margin.toFixed(0)} {currencySymbol}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/[0.05] text-slate-500 dark:bg-white/10 dark:text-slate-300">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* DESKTOP KANBAN / LIST */}
      <div className="hidden md:block">
        {viewMode === 'kanban' ? (
          <div
            className={`grid grid-cols-2 gap-3 lg:grid-cols-3 ${statuses.length >= 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-5'
              }`}
          >
            {statuses.map((st, stIdx) => {
              const validStatusIds = new Set(statuses.map((s) => s.id));
              const colOrders = orders.filter((o) =>
                stIdx === 0
                  ? o.status_id === st.id ||
                  !o.status_id ||
                  !validStatusIds.has(o.status_id)
                  : o.status_id === st.id
              );
              const visibleOrders = st.is_final
                ? colOrders.slice(0, finalVisibleCount)
                : colOrders;
              const hasMoreFinal =
                st.is_final && colOrders.length > finalVisibleCount;
              const colSum = colOrders.reduce(
                (s, o) => s + Number(o.total_amount || 0),
                0
              );

              return (
                <div
                  key={st.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedOrderId) {
                      requestMoveOrder(draggedOrderId, st.id);
                      setDraggedOrderId(null);
                    }
                  }}
                  className="ios-glass flex min-w-0 flex-col overflow-hidden rounded-[26px] p-2.5"
                  style={{ borderTopWidth: '3px', borderTopColor: st.color }}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: st.color }}
                      />
                      <h3 className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {st.name}
                      </h3>
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        {colOrders.length}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                      {colSum.toFixed(0)} {currencySymbol}
                    </span>
                  </div>

                  <div className="max-h-[65vh] space-y-2 overflow-y-auto pr-0.5">
                    {visibleOrders.map((ord) => (
                      <div
                        key={ord.id}
                        draggable
                        onDragStart={() => setDraggedOrderId(ord.id)}
                        onClick={() =>
                          router.push(`/w/${org.slug}/orders/${ord.id}`)
                        }
                        className="cursor-pointer rounded-2xl border border-white/80 bg-white/55 p-3.5 shadow-[0_4px_16px_-4px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/75 hover:shadow-md active:cursor-grabbing dark:border-white/12 dark:bg-white/[0.06] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] dark:hover:border-white/20 dark:hover:bg-white/[0.1]"
                        style={{
                          borderLeftWidth: '3px',
                          borderLeftColor: st.color || org.primary_color,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-400">
                              #{ord.order_number}
                            </span>
                            <span className="truncate text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                              {new Date(ord.created_at).toLocaleString('uk-UA', {
                                timeZone: 'Europe/Kyiv',
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <span className="shrink-0 truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                            {ord.source_name}
                          </span>
                        </div>

                        <p className="mt-1.5 flex items-center gap-1.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                          <User className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {ord.client?.contact_person || 'Без клієнта'}
                          </span>
                        </p>

                        {ord.order_items && ord.order_items.length > 0 && (
                          <div className="mt-2 space-y-1 rounded-xl border border-white/60 bg-white/45 p-2 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
                            {ord.order_items.slice(0, 2).map((item) => {
                              const attrText = item.attributes
                                ? Object.entries(item.attributes)
                                  .filter(
                                    ([k, v]) =>
                                      k !== 'Артикул' &&
                                      k !== 'Макет' &&
                                      k !== 'Макети' &&
                                      String(v).trim() !== ''
                                  )
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(' • ')
                                : '';
                              return (
                                <div key={item.id} className="leading-tight">
                                  <div className="flex items-start justify-between gap-1.5">
                                    <span className="line-clamp-1 font-medium text-slate-700 dark:text-slate-200">
                                      {item.name}
                                    </span>
                                    <span className="shrink-0 font-mono text-[10px] font-bold text-slate-800 dark:text-white">
                                      ×{item.qty}
                                    </span>
                                  </div>
                                  {attrText && (
                                    <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
                                      {attrText}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                            {ord.order_items.length > 2 && (
                              <p className="text-[10px] font-medium text-slate-400">
                                +{ord.order_items.length - 2} позиц.
                              </p>
                            )}
                          </div>
                        )}

                        {ord.ttn && (
                          <p className="mt-1 flex items-center gap-1 truncate font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                            <Truck className="h-3 w-3 shrink-0" /> {ord.ttn}
                          </p>
                        )}

                        {ord.deadline && (() => {
                          const todayStr = new Date().toISOString().slice(0, 10);
                          const isOverdue = !st.is_final && ord.deadline < todayStr;
                          const isToday = ord.deadline === todayStr;
                          return (
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${isOverdue
                                  ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400'
                                  : isToday
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
                                    : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                                  }`}
                              >
                                <CalendarDays className="h-2.5 w-2.5" />
                                {ord.deadline.split('-').reverse().join('.')}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${ord.production_status === 'done'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                                  : ord.production_status === 'in_progress'
                                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400'
                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
                                  }`}
                              >
                                {ord.production_status === 'done'
                                  ? 'Вироблено ✓'
                                  : ord.production_status === 'in_progress'
                                    ? 'У виробництві'
                                    : 'Черга вир.'}
                              </span>
                            </div>
                          );
                        })()}

                        <div className="mt-2.5 flex items-center justify-between border-t border-slate-900/[0.06] pt-2 dark:border-white/10">
                          <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                            {Number(ord.total_amount).toFixed(0)} {currencySymbol}
                          </span>
                          {canViewCost && ord.total_cost !== undefined && (
                            <span className="text-[10px] font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                              +
                              {(
                                Number(ord.total_amount) -
                                Number(ord.total_cost)
                              ).toFixed(0)}{' '}
                              {currencySymbol}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}

                    {hasMoreFinal && (
                      <button
                        type="button"
                        onClick={() => setFinalVisibleCount((c) => c + 5)}
                        className="w-full rounded-xl border border-dashed border-white/75 bg-white/40 py-2 text-xs font-semibold text-slate-700 transition hover:bg-white/65 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                      >
                        Завантажити ще (+5 з {colOrders.length - finalVisibleCount})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="ios-glass overflow-hidden rounded-[26px]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-900/[0.06] bg-white/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">№</th>
                    <th className="px-5 py-3.5">Дата і час</th>
                    <th className="px-5 py-3.5">Клієнт</th>
                    <th className="px-5 py-3.5">Етап</th>
                    <th className="px-5 py-3.5">ТТН / Доставка</th>
                    <th className="px-5 py-3.5">Сума</th>
                    {canViewCost && <th className="px-5 py-3.5">Маржа</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/10">
                  {orders.map((ord) => {
                    const st = statuses.find((s) => s.id === ord.status_id);
                    return (
                      <tr
                        key={ord.id}
                        onClick={() =>
                          router.push(`/w/${org.slug}/orders/${ord.id}`)
                        }
                        className="cursor-pointer transition hover:bg-white/60 dark:hover:bg-white/[0.04]"
                      >
                        <td className="px-5 py-3.5">
                          <span className="rounded-lg bg-slate-900/[0.05] px-2 py-1 font-mono text-xs font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                            #{ord.order_number}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {new Date(ord.created_at).toLocaleString('uk-UA', {
                            timeZone: 'Europe/Kyiv',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                          {ord.client?.contact_person || 'Без клієнта'}
                        </td>
                        <td
                          className="px-5 py-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={ord.status_id || ''}
                            onChange={(e) =>
                              requestMoveOrder(ord.id, e.target.value)
                            }
                            style={
                              st
                                ? {
                                    backgroundColor: `${st.color}18`,
                                    color: st.color,
                                    borderColor: `${st.color}40`,
                                  }
                                : undefined
                            }
                            className="rounded-full border px-3 py-1 text-xs font-bold outline-none dark:bg-[#131722]"
                          >
                            {statuses.map((s) => (
                              <option
                                key={s.id}
                                value={s.id}
                                className="bg-white text-slate-900 dark:bg-[#131722] dark:text-white"
                              >
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                          {ord.ttn || ord.delivery_city || '—'}
                        </td>
                        <td className="px-5 py-3.5 font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {Number(ord.total_amount).toFixed(2)} {currencySymbol}
                        </td>
                        {canViewCost && (
                          <td className="px-5 py-3.5 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {(
                              Number(ord.total_amount) -
                              Number(ord.total_cost || 0)
                            ).toFixed(2)}{' '}
                            {currencySymbol}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Сторінка <strong className="text-slate-900 dark:text-white">{currentPage}</strong> з{' '}
            <strong className="text-slate-900 dark:text-white">{totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
              className="ios-glass inline-flex items-center gap-1 rounded-2xl px-3.5 py-2 font-semibold text-slate-700 transition hover:-translate-y-0.5 disabled:opacity-40 dark:text-slate-200"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Назад
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => goToPage(currentPage + 1)}
              className="ios-glass inline-flex items-center gap-1 rounded-2xl px-3.5 py-2 font-semibold text-slate-700 transition hover:-translate-y-0.5 disabled:opacity-40 dark:text-slate-200"
            >
              Вперед <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM-SHEET / MODAL: CREATE ORDER */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Нове замовлення
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-4">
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
                        onClick={() => {
                          setClientId('');
                          setSelectedClient(null);
                          setClientQuery('');
                        }}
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
                          onFocus={() => setClientDropdownOpen(true)}
                          onChange={(e) => {
                            setClientQuery(e.target.value);
                            setClientDropdownOpen(true);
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
                              onClick={() => handleSelectClientObj(c)}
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
                            onClick={openInlineClientCreate}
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
                    onChange={(e) => setStatusId(e.target.value)}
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
                    onChange={(e) => setWarehouseId(e.target.value)}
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
                      onClick={() => setCreatingClientOpen(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="ПІБ / Контактна особа *"
                      className={inputCls}
                    />
                    <input
                      value={newClientPhone}
                      onChange={(e) => setNewClientPhone(e.target.value)}
                      placeholder="Телефон"
                      className={inputCls}
                    />
                    <input
                      value={newClientCompany}
                      onChange={(e) => setNewClientCompany(e.target.value)}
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
                      onClick={handleCreateInlineClient}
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
                  <button
                    type="button"
                    onClick={() =>
                      setItems([...items, emptyDraftItem(printZones[0])])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <Plus className="h-3.5 w-3.5" /> Додати позицію
                  </button>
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
                          onFocus={() => setActiveItemIdx(idx)}
                          onBlur={() =>
                            setTimeout(
                              () =>
                                setActiveItemIdx((curr) =>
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
                            setItems(next);
                            setActiveItemIdx(idx);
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
                                  handleProductPick(idx, p);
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
                          setItems(next);
                        }}
                        onBlur={() => {
                          if (item.qty === '' || Number(item.qty) < 1) {
                            const next = [...items];
                            next[idx] = { ...item, qty: 1 };
                            setItems(next);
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
                          setItems(next);
                        }}
                        onBlur={() => {
                          if (item.unitPrice === '') {
                            const next = [...items];
                            next[idx] = {
                              ...item,
                              unitPrice: 0,
                              basePrice: 0,
                            };
                            setItems(next);
                          }
                        }}
                        placeholder="Ціна"
                        className="col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white sm:col-span-2"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setItems(items.filter((_, i) => i !== idx))
                        }
                        className="col-span-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 sm:col-span-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>

                      {/* Print / Branding Constructor + Compressed Mockup */}
                      <div className="col-span-12 space-y-2 pt-1">
                        {item.brandingMode === 'apparel' && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-white/10">
                              <button
                                type="button"
                                onClick={() =>
                                  handleApparelMethodChange(idx, 'dtf')
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${item.apparelMethod === 'dtf'
                                  ? 'bg-indigo-600 text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                                  }`}
                              >
                                DTF-друк (рулон)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleApparelMethodChange(idx, 'embroidery')
                                }
                                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${item.apparelMethod === 'embroidery'
                                  ? 'bg-indigo-600 text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                                  }`}
                              >
                                Вишивка
                              </button>
                            </div>
                            <span className="text-[10px] font-medium text-slate-400">
                              Категорія: Одяг
                            </span>
                          </div>
                        )}

                        {item.brandingMode === 'sublimation' && (
                          <div className="flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                            <span className="font-semibold">
                              Сублімація • Без зон — прикріпіть візуалку/макет
                            </span>
                            <span className="text-[10px] opacity-80">
                              Ціна та собів. з номенклатури
                            </span>
                          </div>
                        )}

                        {item.brandingMode === 'none' && (
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-slate-400">
                              Звичайна позиція (або оберіть товар з категорії)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...items];
                                next[idx] = {
                                  ...item,
                                  brandingMode: 'apparel',
                                };
                                setItems(next);
                              }}
                              className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              + Увімкнути DTF / Вишивку
                            </button>
                          </div>
                        )}

                        {/* DTF Roll Calculator Zone Builder (only for apparel + dtf) */}
                        {item.brandingMode === 'apparel' &&
                          item.apparelMethod === 'dtf' && (
                            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-2 dark:border-indigo-500/20 dark:bg-indigo-500/5">
                              {printZones.length > 0 ? (
                                <select
                                  value={item.draftZoneId || printZones[0].id}
                                  onChange={(e) => {
                                    const chosen = printZones.find(
                                      (z) => z.id === e.target.value
                                    );
                                    const next = [...items];
                                    next[idx] = {
                                      ...item,
                                      draftZoneId: chosen?.id || '',
                                      draftZone: chosen?.name || item.draftZone,
                                      draftW: chosen
                                        ? Number(chosen.default_width_cm)
                                        : item.draftW,
                                      draftH: chosen
                                        ? Number(chosen.default_height_cm)
                                        : item.draftH,
                                    };
                                    setItems(next);
                                  }}
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium dark:border-white/10 dark:bg-[#131722] dark:text-white"
                                >
                                  {printZones.map((z) => (
                                    <option key={z.id} value={z.id}>
                                      {z.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <select
                                  value={item.draftZone}
                                  onChange={(e) => {
                                    const next = [...items];
                                    next[idx] = {
                                      ...item,
                                      draftZone: e.target.value,
                                    };
                                    setItems(next);
                                  }}
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium dark:border-white/10 dark:bg-[#131722] dark:text-white"
                                >
                                  {FALLBACK_PRINT_ZONES.map((z) => (
                                    <option key={z} value={z}>
                                      {z}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                                <input
                                  type="number"
                                  min="1"
                                  value={item.draftW}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const next = [...items];
                                    next[idx] = {
                                      ...item,
                                      draftW: raw === '' ? '' : Number(raw),
                                    };
                                    setItems(next);
                                  }}
                                  onBlur={() => {
                                    if (item.draftW === '') {
                                      const next = [...items];
                                      next[idx] = { ...item, draftW: 10 };
                                      setItems(next);
                                    }
                                  }}
                                  className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center text-[11px] dark:border-white/10 dark:bg-white/5 dark:text-white"
                                  title="Ширина (см)"
                                />
                                <span>×</span>
                                <input
                                  type="number"
                                  min="1"
                                  value={item.draftH}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const next = [...items];
                                    next[idx] = {
                                      ...item,
                                      draftH: raw === '' ? '' : Number(raw),
                                    };
                                    setItems(next);
                                  }}
                                  onBlur={() => {
                                    if (item.draftH === '') {
                                      const next = [...items];
                                      next[idx] = { ...item, draftH: 10 };
                                      setItems(next);
                                    }
                                  }}
                                  className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center text-[11px] dark:border-white/10 dark:bg-white/5 dark:text-white"
                                  title="Висота (см)"
                                />
                                <span>см</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAddDtfZone(idx)}
                                className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                              >
                                + Зона DTF
                              </button>

                              {item.dtfZones.map((z, zIdx) => {
                                const calc = calculateDtfNesting({
                                  widthCm: z.widthCm,
                                  heightCm: z.heightCm,
                                  qty: Number(item.qty) || 1,
                                  settings: org.dtf_settings,
                                });
                                return (
                                  <span
                                    key={zIdx}
                                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 shadow-2xs dark:bg-[#131722] dark:text-indigo-300"
                                  >
                                    {z.zone} ({z.widthCm}×{z.heightCm}см •{' '}
                                    {calc.meters}м
                                    {canViewCost
                                      ? ` • собів. +${calc.costPerUnit.toFixed(1)}${currencySymbol}`
                                      : ''}
                                    )
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveDtfZone(idx, zIdx)
                                      }
                                      className="text-slate-400 hover:text-red-500"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          )}

                        {/* Fixed Print / Embroidery Options (for apparel) */}
                        {item.brandingMode === 'apparel' &&
                          printOptions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {printOptions.map((opt) => {
                                const active = item.selectedOptionIds.includes(
                                  opt.id
                                );
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() =>
                                      togglePrintOption(idx, opt.id)
                                    }
                                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${active
                                      ? 'border-indigo-600 bg-indigo-600 text-white'
                                      : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                                      }`}
                                  >
                                    {opt.name} (+{Number(opt.price).toFixed(0)}
                                    {currencySymbol})
                                  </button>
                                );
                              })}
                            </div>
                          )}

                        <div className="grid grid-cols-12 gap-1.5">
                          <input
                            value={item.mockupUrl}
                            onChange={(e) => {
                              const next = [...items];
                              next[idx] = { ...item, mockupUrl: e.target.value };
                              setItems(next);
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
                                if (f) handleMockupUpload(idx, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>

                        {canViewCost &&
                          (item.dtfZones.length > 0 ||
                            item.selectedOptionIds.length > 0 ||
                            item.unitCost > 0) && (() => {
                              const qty = Number(item.qty) || 1;
                              const unitPrice = Number(item.unitPrice) || 0;
                              const itemRevenue = unitPrice * qty;
                              const itemCostTotal = item.unitCost * qty;
                              const itemMargin = itemRevenue - itemCostTotal;
                              const itemMarginPct =
                                itemRevenue > 0
                                  ? Math.round((itemMargin / itemRevenue) * 100)
                                  : 0;
                              const chosenOpts =
                                item.brandingMode === 'apparel'
                                  ? printOptions.filter((o) =>
                                    item.selectedOptionIds.includes(o.id)
                                  )
                                  : [];
                              const baseMargin =
                                (item.basePrice - item.baseCost) * qty;

                              return (
                                <div className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-2.5 text-[11px] dark:border-white/10 dark:bg-white/[0.03]">
                                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                    <span>Деталізація (×{qty} шт)</span>
                                    <span>Собівартість / Продаж / Маржа</span>
                                  </div>

                                  {(item.baseCost > 0 || item.basePrice > 0) && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                                      <span className="truncate font-medium">
                                        Заготовка: {item.name || 'Товар'}
                                      </span>
                                      <div className="flex items-center gap-2 font-mono">
                                        <span>
                                          собів. {(item.baseCost * qty).toFixed(0)}
                                          {currencySymbol}
                                          {qty > 1
                                            ? ` (${item.baseCost.toFixed(0)}/шт)`
                                            : ''}
                                        </span>
                                        <span className="text-slate-300 dark:text-slate-600">
                                          •
                                        </span>
                                        <span>
                                          прод. {(item.basePrice * qty).toFixed(0)}
                                          {currencySymbol}
                                        </span>
                                        <span className="text-slate-300 dark:text-slate-600">
                                          •
                                        </span>
                                        <span
                                          className={
                                            baseMargin >= 0
                                              ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                                              : 'font-semibold text-red-600 dark:text-red-400'
                                          }
                                        >
                                          {baseMargin >= 0 ? '+' : ''}
                                          {baseMargin.toFixed(0)}
                                          {currencySymbol}
                                        </span>
                                      </div>
                                    </div>
                                  )}

                                  {item.brandingMode === 'apparel' &&
                                    item.apparelMethod === 'dtf' &&
                                    item.dtfZones.map((z, zIdx) => {
                                      const calc = calculateDtfNesting({
                                        widthCm: z.widthCm,
                                        heightCm: z.heightCm,
                                        qty,
                                        settings: org.dtf_settings,
                                      });
                                      const zoneCostTotal = calc.costPerUnit * qty;
                                      const pressCostTotal =
                                        calc.pressCostPerUnit * qty;
                                      const zoneRecTotal =
                                        calc.recommendedPricePerUnit * qty;
                                      const zoneMargin =
                                        zoneRecTotal - zoneCostTotal;
                                      return (
                                        <div
                                          key={zIdx}
                                          className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
                                        >
                                          <span className="truncate">
                                            <span className="font-medium text-indigo-700 dark:text-indigo-300">
                                              DTF {z.zone}
                                            </span>{' '}
                                            <span className="text-slate-400">
                                              ({z.widthCm}×{z.heightCm}см •{' '}
                                              {calc.perRow}/ряд • {calc.meters}м)
                                            </span>
                                          </span>
                                          <div className="flex flex-wrap items-center gap-1.5 font-mono">
                                            <span>
                                              {pressCostTotal > 0 ? (
                                                <>
                                                  плівка {calc.filmCostTotal.toFixed(1)}
                                                  {currencySymbol} + прес{' '}
                                                  {pressCostTotal.toFixed(0)}
                                                  {currencySymbol} ={' '}
                                                  <strong>
                                                    {zoneCostTotal.toFixed(1)}
                                                    {currencySymbol}
                                                  </strong>
                                                </>
                                              ) : (
                                                <>
                                                  плівка{' '}
                                                  <strong>
                                                    {calc.filmCostTotal.toFixed(1)}
                                                    {currencySymbol}
                                                  </strong>
                                                </>
                                              )}
                                              {qty > 1
                                                ? ` (${calc.costPerUnit.toFixed(1)}/шт)`
                                                : ''}
                                            </span>
                                            <span className="text-slate-300 dark:text-slate-600">
                                              •
                                            </span>
                                            <span>
                                              рек. {zoneRecTotal.toFixed(0)}
                                              {currencySymbol}
                                            </span>
                                            <span className="text-slate-300 dark:text-slate-600">
                                              •
                                            </span>
                                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                              +{zoneMargin.toFixed(0)}
                                              {currencySymbol}
                                            </span>
                                          </div>
                                        </div>
                                      );
                                    })}

                                  {chosenOpts.map((opt) => {
                                    const optCostTotal =
                                      (Number(opt.cost_price) || 0) * qty;
                                    const optPriceTotal =
                                      (Number(opt.price) || 0) * qty;
                                    const optMargin = optPriceTotal - optCostTotal;
                                    return (
                                      <div
                                        key={opt.id}
                                        className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
                                      >
                                        <span className="truncate font-medium">
                                          Опція: {opt.name}
                                        </span>
                                        <div className="flex items-center gap-2 font-mono">
                                          <span>
                                            собів. {optCostTotal.toFixed(0)}
                                            {currencySymbol}
                                          </span>
                                          <span className="text-slate-300 dark:text-slate-600">
                                            •
                                          </span>
                                          <span>
                                            прод. {optPriceTotal.toFixed(0)}
                                            {currencySymbol}
                                          </span>
                                          <span className="text-slate-300 dark:text-slate-600">
                                            •
                                          </span>
                                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                            +{optMargin.toFixed(0)}
                                            {currencySymbol}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}

                                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-1.5 dark:border-white/10">
                                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                                      Підсумок позиції: собів.{' '}
                                      <span className="font-mono">
                                        {item.unitCost.toFixed(2)} {currencySymbol}/шт
                                      </span>
                                      {qty > 1 && (
                                        <span className="ml-1 font-normal text-slate-500">
                                          (разом {itemCostTotal.toFixed(0)}{' '}
                                          {currencySymbol})
                                        </span>
                                      )}
                                    </span>
                                    <span
                                      className={`font-semibold ${itemMargin >= 0
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-red-600 dark:text-red-400'
                                        }`}
                                    >
                                      Маржа: {itemMargin >= 0 ? '+' : ''}
                                      {itemMargin.toFixed(0)} {currencySymbol} (
                                      {itemMarginPct}%)
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}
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
                        className={`font-semibold ${totalMargin >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                          }`}
                      >
                        Маржа: {totalMargin >= 0 ? '+' : ''}
                        {totalMargin.toFixed(2)} {currencySymbol} (
                        {totalMarginPct}%)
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
                <input
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="Місто (НП)"
                  className={inputCls}
                />
                <input
                  value={deliveryWarehouse}
                  onChange={(e) => setDeliveryWarehouse(e.target.value)}
                  placeholder="Відділення НП"
                  className={inputCls}
                />
                <input
                  value={ttn}
                  onChange={(e) => setTtn(e.target.value)}
                  placeholder="ТТН (якщо вже є)"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Коментар до замовлення..."
                className={inputCls}
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ backgroundColor: org.primary_color }}
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Створити замовлення
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stage Change Confirmation Modal (Kanban / List) */}
      {pendingMove && (() => {
        const currentStage = statuses.find(
          (s) => s.id === pendingMove.order.status_id
        );
        const isCancelTarget = /скасов/i.test(pendingMove.targetStage.name);
        const needsDeadline =
          pendingMove.targetStage.position > 0 &&
          !isCancelTarget &&
          !pendingMove.order.deadline;
        const canConfirm = !needsDeadline || Boolean(modalDeadline.trim());

        const addDaysStr = (days: number) => {
          const d = new Date();
          d.setDate(d.getDate() + days);
          return d.toISOString().slice(0, 10);
        };

        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => !movingStage && setPendingMove(null)}
          >
            <div
              className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Підтвердити зміну етапу?
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Ви дійсно підтверджуєте переведення замовлення{' '}
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      #{pendingMove.order.order_number}
                    </span>{' '}
                    на етап{' '}
                    <strong className="text-slate-900 dark:text-white">
                      «{pendingMove.targetStage.name}»
                    </strong>
                    ?
                  </p>
                </div>
                <button
                  type="button"
                  disabled={movingStage}
                  onClick={() => setPendingMove(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-xs font-semibold dark:border-white/10 dark:bg-white/5">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: currentStage?.color || '#94a3b8',
                    }}
                  />
                  {currentStage?.name || 'Поточний'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="inline-flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        pendingMove.targetStage.color || org.primary_color,
                    }}
                  />
                  {pendingMove.targetStage.name}
                </span>
              </div>

              {needsDeadline && (
                <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Для переходу в «{pendingMove.targetStage.name}» вкажіть
                    дедлайн відвантаження:
                  </p>
                  <input
                    type="date"
                    value={modalDeadline}
                    onChange={(e) => setModalDeadline(e.target.value)}
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none dark:border-amber-500/30 dark:bg-[#131722] dark:text-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Сьогодні', days: 0 },
                      { label: 'Завтра', days: 1 },
                      { label: '+3 дні', days: 3 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setModalDeadline(addDaysStr(preset.days))}
                        className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-white/5 dark:text-amber-300"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={movingStage}
                  onClick={() => setPendingMove(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                >
                  Скасувати
                </button>
                <button
                  type="button"
                  disabled={movingStage || !canConfirm}
                  onClick={() =>
                    moveOrderStatus(
                      pendingMove.order.id,
                      pendingMove.targetStage.id,
                      needsDeadline ? modalDeadline : undefined
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${isCancelTarget ? 'bg-red-600 hover:bg-red-700' : ''
                    }`}
                  style={
                    isCancelTarget
                      ? undefined
                      : {
                        backgroundColor:
                          pendingMove.targetStage.color || org.primary_color,
                      }
                  }
                >
                  {movingStage ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Підтвердити
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
