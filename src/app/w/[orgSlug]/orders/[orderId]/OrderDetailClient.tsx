'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { compressMockupToWebp } from '@/lib/compressImage';
import { calculateDtfNesting } from '@/lib/dtfCalculator';
import {
  applyMockupUrlsToAttributes,
  extractMockupUrls,
} from '@/lib/mockups';
import { StageConfirmModal } from './components/StageConfirmModal';
import { DeleteOrderModal } from './components/DeleteOrderModal';
import { InvoiceChoiceModal } from './components/InvoiceChoiceModal';
import { OrderHeaderBar } from './components/OrderHeaderBar';
import { OrderMockupsSection } from './components/OrderMockupsSection';
import { OrderDeliverySection } from './components/OrderDeliverySection';
import { OrderSidebarPanels } from './components/OrderSidebarPanels';
import {
  emptyDetailItem,
  type DtfZoneDraft,
  type ItemDraft,
} from './components/types';
import type {
  AuditLogRecord,
  BrandingMethod,
  BrandingMode,
  CashflowRecord,
  OrderItemBrandingRecord,
  OrderRecord,
  OrderStatus,
  Organization,
  PrintOptionRecord,
  PrintZoneRecord,
  ProductCategoryRecord,
  ProductRecord,
} from '@/types/crm';
import {
  ArrowLeft,
  Loader2,
  Plus,
  Trash2,
  ImagePlus,
  X,
} from 'lucide-react';

export default function OrderDetailClient({
  org,
  initialOrder,
  initialItems,
  initialBrandings = [],
  statuses,
  products,
  productCategories = [],
  printOptions = [],
  printZones = [],
  warehouses,
  initialPayments,
  initialAuditLogs = [],
  canViewCost,
  canCashflow,
  canDelete,
}: {
  org: Organization;
  initialOrder: OrderRecord;
  initialItems: Array<{
    id?: string;
    product_id: string | null;
    name: string;
    qty: number;
    unit_price: number;
    unit_cost: number;
    attributes?: Record<string, string> | null;
  }>;
  initialBrandings?: OrderItemBrandingRecord[];
  statuses: OrderStatus[];
  products: ProductRecord[];
  productCategories?: ProductCategoryRecord[];
  printOptions?: PrintOptionRecord[];
  printZones?: PrintZoneRecord[];
  warehouses: Array<{ id: string; name: string; is_default: boolean }>;
  initialPayments: CashflowRecord[];
  initialAuditLogs?: AuditLogRecord[];
  canViewCost: boolean;
  canCashflow: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<OrderRecord>(initialOrder);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(initialAuditLogs);
  const [brandings, setBrandings] =
    useState<OrderItemBrandingRecord[]>(initialBrandings);
  const [statusId, setStatusId] = useState(initialOrder.status_id || '');
  const [warehouseId, setWarehouseId] = useState(initialOrder.warehouse_id || '');
  const [ttn, setTtn] = useState(initialOrder.ttn || '');
  const [deliveryCity, setDeliveryCity] = useState(
    initialOrder.delivery_city || ''
  );
  const [deliveryWarehouse, setDeliveryWarehouse] = useState(
    initialOrder.delivery_warehouse || ''
  );
  const [notes, setNotes] = useState(initialOrder.notes || '');
  const [deadline, setDeadline] = useState(initialOrder.deadline || '');
  const [savingDeadline, setSavingDeadline] = useState(false);
  const [invoiceChoiceOpen, setInvoiceChoiceOpen] = useState(false);
  const [uploadingMockupIdx, setUploadingMockupIdx] = useState<number | null>(
    null
  );
  const [mockupUrlDrafts, setMockupUrlDrafts] = useState<Record<number, string>>(
    {}
  );
  const [failedMockupPreviews, setFailedMockupPreviews] = useState<
    Record<string, boolean>
  >({});
  const [activeMockupIdx, setActiveMockupIdx] = useState(0);
  const priceTiers = org.price_tiers || [];
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [dragOverMockupIdx, setDragOverMockupIdx] = useState<number | null>(
    null
  );

  const [items, setItems] = useState<ItemDraft[]>(() => {
    if (initialItems.length === 0) return [emptyDetailItem(printZones[0])];
    return initialItems.map((it) => {
      const itemBrandings = it.id
        ? initialBrandings.filter((b) => b.order_item_id === it.id)
        : [];
      const dtfZones: DtfZoneDraft[] = itemBrandings
        .filter((b) => b.method === 'dtf' && !b.print_option_id)
        .map((b) => ({
          printZoneId: b.print_zone_id,
          zone: b.zone_name,
          widthCm: Number(b.width_cm) || 10,
          heightCm: Number(b.height_cm) || 10,
        }));
      const selectedOptionIds = itemBrandings
        .map((b) => b.print_option_id)
        .filter((id): id is string => Boolean(id));

      const matchedProd = it.product_id
        ? products.find((p) => p.id === it.product_id)
        : undefined;
      const matchedCat = matchedProd?.category_id
        ? productCategories.find((c) => c.id === matchedProd.category_id)
        : undefined;

      let brandingMode: BrandingMode = matchedCat?.branding_mode || 'none';
      let apparelMethod: 'dtf' | 'embroidery' = 'dtf';

      if (itemBrandings.some((b) => b.method === 'sublimation')) {
        brandingMode = 'sublimation';
      } else if (itemBrandings.some((b) => b.method === 'embroidery')) {
        brandingMode = 'apparel';
        apparelMethod = 'embroidery';
      } else if (itemBrandings.some((b) => b.method === 'dtf')) {
        brandingMode = 'apparel';
        apparelMethod = 'dtf';
      }

      const brandingPriceSum = itemBrandings
        .filter((b) => b.method !== 'sublimation')
        .reduce((s, b) => s + (Number(b.unit_price) || 0), 0);
      const brandingCostSum = itemBrandings
        .filter((b) => b.method !== 'sublimation')
        .reduce((s, b) => s + (Number(b.unit_cost) || 0), 0);

      const basePrice = matchedProd
        ? Number(matchedProd.sale_price) || 0
        : Math.max(0, Number(it.unit_price) - brandingPriceSum);
      const baseCost = matchedProd
        ? Number(matchedProd.cost_price ?? 0) || 0
        : Math.max(0, Number(it.unit_cost) - brandingCostSum);

      const itemMockups = extractMockupUrls(it.attributes);
      return {
        ...emptyDetailItem(printZones[0]),
        id: it.id,
        product_id: it.product_id,
        name: it.name,
        qty: Number(it.qty) || 1,
        base_price: basePrice,
        base_cost: baseCost,
        unit_price: Number(it.unit_price) || 0,
        unit_cost: Number(it.unit_cost) || 0,
        brandingMode,
        apparelMethod,
        dtfZones,
        selectedOptionIds,
        mockupUrl: itemMockups[0] || '',
        mockupUrls: itemMockups,
        attributes: it.attributes,
      };
    });
  });
  const [payments, setPayments] = useState<CashflowRecord[]>(initialPayments);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isEditingItems, setIsEditingItems] = useState(false);
  const [isEditingDelivery, setIsEditingDelivery] = useState(false);
  const [pendingStage, setPendingStage] = useState<OrderStatus | null>(null);
  const [modalDeadline, setModalDeadline] = useState('');
  const [changingStage, setChangingStage] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState(false);

  // Payment quick-add
  const [paying, setPaying] = useState(false);

  // NP quick search
  const [npSearching, setNpSearching] = useState(false);
  const [npCities, setNpCities] = useState<
    Array<{ Present: string; DeliveryCity: string }>
  >([]);
  const [npCityRef, setNpCityRef] = useState('');
  const [npWarehouses, setNpWarehouses] = useState<
    Array<{ Description: string; Ref: string }>
  >([]);
  const [npWhSearching, setNpWhSearching] = useState(false);
  const [npWarehouseRef, setNpWarehouseRef] = useState('');
  const [creatingTtn, setCreatingTtn] = useState(false);

  const currencySymbol =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const totalAmount = items.reduce(
    (sum, i) => sum + (Number(i.qty) || 0) * (Number(i.unit_price) || 0),
    0
  );
  const totalCost = items.reduce(
    (sum, i) => sum + (Number(i.qty) || 0) * (Number(i.unit_cost) || 0),
    0
  );
  const totalPaid = payments
    .filter((p) => p.type === 'income')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const remaining = Math.max(0, totalAmount - totalPaid);

  function recalcDetailItem(
    item: ItemDraft,
    optionIds: string[] = item.selectedOptionIds,
    zones: DtfZoneDraft[] = item.dtfZones,
    qtyOverride?: number
  ): ItemDraft {
    const qty = Math.max(1, Number(qtyOverride ?? item.qty) || 1);
    const useDtf =
      item.brandingMode === 'apparel' && item.apparelMethod === 'dtf';
    const useOpts = item.brandingMode === 'apparel';

    const chosen = useOpts
      ? printOptions.filter((o) => optionIds.includes(o.id))
      : [];
    const optPrice = chosen.reduce((s, o) => s + (Number(o.price) || 0), 0);
    const optCost = chosen.reduce((s, o) => s + (Number(o.cost_price) || 0), 0);

    let dtfCost = 0;
    let dtfPrice = 0;
    if (useDtf) {
      for (const z of zones) {
        const calc = calculateDtfNesting({
          widthCm: z.widthCm,
          heightCm: z.heightCm,
          qty,
          settings: org.dtf_settings,
        });
        dtfCost += calc.costPerUnit;
        dtfPrice += calc.recommendedPricePerUnit;
      }
    }

    return {
      ...item,
      qty,
      selectedOptionIds: optionIds,
      dtfZones: zones,
      unit_price: Number((item.base_price + optPrice + dtfPrice).toFixed(2)),
      unit_cost: Number((item.base_cost + optCost + dtfCost).toFixed(2)),
    };
  }

  function handleProductSelect(idx: number, prodId: string) {
    const prod = products.find((p) => p.id === prodId);
    const next = [...items];
    const prev = next[idx];
    if (prod) {
      const cat = prod.category_id
        ? productCategories.find((c) => c.id === prod.category_id)
        : undefined;
      const mode: BrandingMode = cat?.branding_mode || 'none';
      const keepApparel = mode === 'apparel';
      next[idx] = recalcDetailItem(
        {
          ...prev,
          product_id: prod.id,
          name: prod.name,
          base_price: Number(prod.sale_price) || 0,
          base_cost: Number(prod.cost_price ?? 0) || 0,
          brandingMode: mode,
          apparelMethod: keepApparel ? prev.apparelMethod : 'dtf',
        },
        keepApparel ? prev.selectedOptionIds : [],
        keepApparel ? prev.dtfZones : []
      );
    } else {
      next[idx] = { ...prev, product_id: null };
    }
    setItems(next);
  }

  async function saveItemMockups(
    idx: number,
    nextUrls: string[],
    deletedUrl?: string
  ) {
    const cleanUrls = Array.from(
      new Set(nextUrls.map((u) => u.trim()).filter(Boolean))
    );
    const target = items[idx];
    if (!target) return;

    const nextAttrs = applyMockupUrlsToAttributes(target.attributes, cleanUrls);
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
            ...it,
            mockupUrls: cleanUrls,
            mockupUrl: cleanUrls[0] || '',
            attributes: nextAttrs,
          }
          : it
      )
    );

    if (target.id && !target.id.startsWith('new-')) {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_item_mockups',
          orgId: org.id,
          itemId: target.id,
          attributes: nextAttrs,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(`Не вдалося зберегти макет: ${json.error || 'Помилка'}`);
        return;
      }
      if (deletedUrl && deletedUrl.startsWith('/api/orders/mockup?path=')) {
        fetch(deletedUrl, { method: 'DELETE' }).catch(() => { });
      }
      router.refresh();
    }
  }

  async function handleDetailMockupUpload(
    idx: number,
    files: File | FileList | File[]
  ) {
    const fileArr = files instanceof File ? [files] : Array.from(files);
    const imageFiles = fileArr.filter(
      (f) => f.type.startsWith('image/') || f.size > 0
    );
    if (imageFiles.length === 0) return;

    setUploadingMockupIdx(idx);
    setErrorMsg(null);
    try {
      const uploadedUrls: string[] = [];
      for (const file of imageFiles) {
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
          uploadedUrls.push(data.url);
        } else {
          setErrorMsg(data.error || 'Не вдалося завантажити макет');
        }
      }
      if (uploadedUrls.length > 0) {
        const existing = items[idx]?.mockupUrls || [];
        await saveItemMockups(idx, [...existing, ...uploadedUrls]);
      }
    } finally {
      setUploadingMockupIdx(null);
    }
  }

  const uploadMockupRef = useRef(handleDetailMockupUpload);
  useEffect(() => {
    uploadMockupRef.current = handleDetailMockupUpload;
  });

  useEffect(() => {
    function onWindowPaste(e: ClipboardEvent) {
      if (items.length === 0) return;
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;

      const pastedImages: File[] = [];
      for (let i = 0; i < clipboardItems.length; i++) {
        const ci = clipboardItems[i];
        if (ci.kind === 'file' && ci.type.startsWith('image/')) {
          const f = ci.getAsFile();
          if (f) pastedImages.push(f);
        }
      }
      if (pastedImages.length === 0) return;

      e.preventDefault();
      const targetIdx =
        activeMockupIdx >= 0 && activeMockupIdx < items.length
          ? activeMockupIdx
          : 0;
      uploadMockupRef.current(targetIdx, pastedImages);
    }

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [activeMockupIdx, items.length]);

  async function handleStatusChange(
    newStatusId: string,
    deadlineOverride?: string | null
  ) {
    setErrorMsg(null);
    setChangingStage(true);
    const prevStatus = statusId;
    setStatusId(newStatusId);

    const res = await fetch('/api/orders/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        orderId: order.id,
        newStatusId,
        deadline: deadlineOverride || undefined,
      }),
    });
    const data = await res.json();
    setChangingStage(false);
    if (!res.ok) {
      setErrorMsg(data.error || 'Помилка зміни етапу');
      setStatusId(prevStatus);
      return;
    }
    if (deadlineOverride) {
      setDeadline(deadlineOverride);
      setOrder((o) => ({ ...o, deadline: deadlineOverride }));
    }
    setPendingStage(null);
    if (data.stockDeducted) {
      setOrder((o) => ({ ...o, stock_deducted: true }));
    }
    const stageName = statuses.find((s) => s.id === newStatusId)?.name;
    setAuditLogs((prev) => [
      {
        id: `local-${Date.now()}`,
        org_id: org.id,
        user_id: null,
        user_email: 'Ви (щойно)',
        action: data.deductedNow
          ? 'order.status_and_deduct'
          : 'order.status_changed',
        entity_type: 'order',
        entity_id: order.id,
        metadata: { new_status_id: newStatusId, stage_name: stageName },
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    router.refresh();
  }

  async function handleSaveOrder(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(false);
    setErrorMsg(null);

    const validItems = items.filter((i) => i.name.trim());
    const itemsPayload = validItems.map((i) => {
      const attrs: Record<string, string> = {
        ...(i.attributes || {}),
      };
      const method: BrandingMethod =
        i.brandingMode === 'apparel'
          ? i.apparelMethod
          : i.brandingMode === 'sublimation'
            ? 'sublimation'
            : 'none';
      if (method === 'dtf') attrs['Спосіб'] = 'DTF-друк';
      else if (method === 'embroidery') attrs['Спосіб'] = 'Вишивка';
      else if (method === 'sublimation') attrs['Спосіб'] = 'Сублімація';
      else delete attrs['Спосіб'];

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
      if (allPrint.length > 0) attrs['Нанесення'] = allPrint.join(', ');
      else delete attrs['Нанесення'];

      const syncedAttrs = applyMockupUrlsToAttributes(
        attrs,
        i.mockupUrls.length > 0
          ? i.mockupUrls
          : i.mockupUrl.trim()
            ? [i.mockupUrl.trim()]
            : []
      );

      const qty = Math.max(1, Number(i.qty) || 1);
      const itemBrandings: Array<{
        method: 'dtf' | 'embroidery' | 'sublimation';
        print_zone_id: string | null;
        print_option_id: string | null;
        zone_name: string;
        width_cm?: number | null;
        height_cm?: number | null;
        roll_meters?: number | null;
        film_cost_total?: number;
        press_cost_total?: number;
        unit_cost: number;
        unit_price: number;
      }> = [];

      if (i.brandingMode === 'apparel' && i.apparelMethod === 'dtf') {
        for (const z of i.dtfZones) {
          const calc = calculateDtfNesting({
            widthCm: z.widthCm,
            heightCm: z.heightCm,
            qty,
            settings: org.dtf_settings,
          });
          itemBrandings.push({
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
          itemBrandings.push({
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
        itemBrandings.push({
          method: 'sublimation',
          print_zone_id: null,
          print_option_id: null,
          zone_name: 'Сублімація (макет)',
          unit_cost: i.base_cost,
          unit_price: i.base_price,
        });
      }

      return {
        product_id: i.product_id || null,
        name: i.name.trim(),
        qty,
        unit_price: Number(i.unit_price) || 0,
        unit_cost: Number(i.unit_cost) || 0,
        attributes: syncedAttrs,
        brandings: itemBrandings,
      };
    });

    const res = await fetch(`/api/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_order',
        orgId: org.id,
        warehouseId: warehouseId || null,
        ttn: ttn.trim() || null,
        deliveryCity: deliveryCity.trim() || null,
        deliveryWarehouse: deliveryWarehouse.trim() || null,
        notes: notes.trim() || null,
        deadline: deadline || null,
        totalAmount,
        totalCost,
        items: itemsPayload,
      }),
    });
    const json = await res.json();

    if (!res.ok) {
      setErrorMsg(json.error || 'Не вдалося зберегти замовлення');
      setSaving(false);
      return;
    }

    const insertedItems = (json.insertedItems || []) as Array<{
      id: string;
      attributes: Record<string, string> | null;
    }>;
    if (insertedItems.length > 0) {
      setItems(
        validItems.map((it, idx) => ({
          ...it,
          id: insertedItems[idx]?.id ?? it.id,
          attributes: insertedItems[idx]?.attributes ?? it.attributes,
        }))
      );
    }

    setBrandings((json.brandings || []) as OrderItemBrandingRecord[]);
    setSaving(false);
    setSavedMsg(true);
    setIsEditingItems(false);
    setIsEditingDelivery(false);
    setTimeout(() => setSavedMsg(false), 2500);
    router.refresh();
  }

  async function handleQuickDeadline(nextDate: string) {
    setDeadline(nextDate);
    setSavingDeadline(true);
    setErrorMsg(null);
    const res = await fetch(`/api/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_deadline',
        orgId: org.id,
        deadline: nextDate || null,
      }),
    });
    const json = await res.json();
    setSavingDeadline(false);
    if (!res.ok) {
      setErrorMsg(json.error || 'Не вдалося оновити дедлайн');
      return;
    }
    setOrder((prev) => ({ ...prev, deadline: nextDate || null }));
    router.refresh();
  }

  async function handleRecordPayment() {
    if (remaining <= 0) return;
    setPaying(true);
    const res = await fetch(`/api/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'record_payment',
        orgId: org.id,
        amount: remaining,
      }),
    });
    const json = await res.json();
    if (res.ok && json.payment) {
      setPayments([json.payment as CashflowRecord, ...payments]);
      router.refresh();
    } else if (!res.ok) {
      setErrorMsg(json.error || 'Не вдалося записати оплату');
    }
    setPaying(false);
  }

  async function handleSearchNpCity() {
    if (!deliveryCity.trim()) return;
    setNpSearching(true);
    setErrorMsg(null);
    const res = await fetch('/api/integrations/novaposhta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        action: 'cities',
        cityName: deliveryCity.trim(),
      }),
    });
    const data = await res.json();
    setNpSearching(false);
    if (!res.ok) {
      setErrorMsg(data.error || 'Помилка запиту до Нової Пошти');
      return;
    }
    const addresses = data.data?.[0]?.Addresses || [];
    setNpCities(addresses);
  }

  async function handleSearchNpWarehouses(
    cityRef: string,
    searchString?: string
  ) {
    if (!cityRef) return;
    setNpWhSearching(true);
    setErrorMsg(null);
    const res = await fetch('/api/integrations/novaposhta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        action: 'warehouses',
        cityRef,
        searchString: searchString?.trim() || undefined,
      }),
    });
    const data = await res.json();
    setNpWhSearching(false);
    if (!res.ok) {
      setErrorMsg(data.error || 'Помилка завантаження відділень Нової Пошти');
      return;
    }
    setNpWarehouses(data.data || []);
  }

  async function handleCreateTtn() {
    if (!npCityRef || !npWarehouseRef) {
      setErrorMsg(
        'Спочатку оберіть місто та відділення через пошук Нової Пошти'
      );
      return;
    }
    if (!order.client?.phone) {
      setErrorMsg('У клієнта не вказаний телефон для створення ТТН');
      return;
    }
    setCreatingTtn(true);
    setErrorMsg(null);
    const res = await fetch('/api/integrations/novaposhta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: org.id,
        action: 'create_ttn',
        orderId: order.id,
        recipientCityRef: npCityRef,
        recipientWarehouseRef: npWarehouseRef,
        recipientPhone: order.client.phone,
        recipientName: order.client.contact_person || 'Отримувач',
        cost: String(totalAmount || 500),
        description:
          items
            .map((i) => i.name)
            .filter(Boolean)
            .join(', ')
            .slice(0, 100) || 'Товари',
      }),
    });
    const data = await res.json();
    setCreatingTtn(false);
    if (!res.ok) {
      setErrorMsg(data.error || 'Помилка створення ТТН');
      return;
    }
    setTtn(data.ttn);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
    router.refresh();
  }

  async function handleDeleteOrder() {
    if (!canDelete) return;
    setDeletingOrder(true);
    const res = await fetch(`/api/orders/${order.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orgId: org.id }),
    });
    setDeletingOrder(false);
    if (res.ok) {
      setDeleteModalOpen(false);
      router.push(`/w/${org.slug}/orders`);
      router.refresh();
    } else {
      const json = await res.json().catch(() => ({}));
      setErrorMsg(json.error || 'Не вдалося видалити замовлення');
    }
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-white/40';

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Link
        href={`/w/${org.slug}/orders`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Назад до замовлень
      </Link>

      {/* iOS Liquid Glass Header + Full-Width Segmented Pipeline */}
      <OrderHeaderBar
        orgSlug={org.slug}
        primaryColor={org.primary_color}
        order={order}
        statuses={statuses}
        statusId={statusId}
        totalAmount={totalAmount}
        currencySymbol={currencySymbol}
        auditLogs={auditLogs}
        canDelete={canDelete}
        onOpenInvoiceChoice={() => setInvoiceChoiceOpen(true)}
        onSelectStage={(stage) => {
          setModalDeadline(deadline || '');
          setPendingStage(stage);
        }}
        onOpenDelete={() => setDeleteModalOpen(true)}
      />

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* LEFT 2 COLS: ITEMS + DELIVERY */}
        <form onSubmit={handleSaveOrder} className="space-y-6 lg:col-span-2">
          {/* Items */}
          <div className="ios-glass rounded-[26px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Позиції замовлення ({items.length})
              </h2>
              {!isEditingItems ? (
                <button
                  type="button"
                  onClick={() => setIsEditingItems(true)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                >
                  Редагувати
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {priceTiers.length > 0 && (
                    <select
                      value={selectedTierId}
                      onChange={(e) => {
                        const tierId = e.target.value;
                        setSelectedTierId(tierId);
                        const tier = priceTiers.find((t) => t.id === tierId);
                        if (!tier) return;
                        const coef = Number(tier.coefficient) || 1;
                        setItems((prev) =>
                          prev.map((it) => {
                            const cost = Number(it.base_cost ?? it.unit_cost ?? 0);
                            if (cost <= 0) return it;
                            const nextBase = Math.round(cost * coef * 100) / 100;
                            const printExtra =
                              (Number(it.unit_price) || 0) - (Number(it.base_price) || 0);
                            return {
                              ...it,
                              base_price: nextBase,
                              unit_price:
                                Math.round((nextBase + Math.max(0, printExtra)) * 100) /
                                100,
                            };
                          })
                        );
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                      title="Застосувати групу цін до позицій"
                    >
                      <option value="">Група цін...</option>
                      {priceTiers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} (×{t.coefficient})
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setItems([...items, emptyDetailItem(printZones[0])])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <Plus className="h-3.5 w-3.5" /> Додати позицію
                  </button>
                </div>
              )}
            </div>

            {!isEditingItems ? (
              <div className="divide-y divide-slate-100 dark:divide-white/10">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between gap-1.5 py-3 text-sm sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">
                        {item.name || 'Товар'}
                      </p>
                      {item.attributes &&
                        Object.entries(item.attributes).some(
                          ([k, v]) =>
                            k !== 'Макет' &&
                            k !== 'Макети' &&
                            String(v).trim() !== ''
                        ) && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {Object.entries(item.attributes)
                              .filter(
                                ([k, v]) =>
                                  k !== 'Макет' &&
                                  k !== 'Макети' &&
                                  String(v).trim() !== ''
                              )
                              .map(([k, v]) => (
                                <span
                                  key={k}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300"
                                >
                                  {k}: <strong className="text-slate-900 dark:text-white">{v}</strong>
                                </span>
                              ))}
                          </div>
                        )}
                      {(() => {
                        const itemBrandings = item.id
                          ? brandings.filter((b) => b.order_item_id === item.id)
                          : [];
                        if (itemBrandings.length === 0) return null;
                        return (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {itemBrandings.map((b) => (
                              <span
                                key={b.id}
                                className="inline-flex items-center gap-1 rounded-md border border-indigo-200/70 bg-indigo-50/60 px-2 py-0.5 text-[11px] font-medium text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                              >
                                <span className="uppercase text-[10px] opacity-75">
                                  {b.method}
                                </span>
                                <strong>{b.zone_name}</strong>
                                {b.width_cm && b.height_cm
                                  ? ` (${b.width_cm}×${b.height_cm}см)`
                                  : ''}
                                {b.roll_meters ? ` • ${b.roll_meters}м` : ''}
                                {canViewCost
                                  ? ` • собів. ${Number(b.unit_cost).toFixed(1)}${currencySymbol}/шт`
                                  : ''}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex shrink-0 items-center gap-4 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      <span>
                        {item.qty} × {Number(item.unit_price).toFixed(2)} {currencySymbol}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {(Number(item.qty) * Number(item.unit_price)).toFixed(2)}{' '}
                        {currencySymbol}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0 dark:border-white/10"
                  >
                    <select
                      value={item.product_id || ''}
                      onChange={(e) => handleProductSelect(idx, e.target.value)}
                      className="col-span-12 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-white/10 dark:bg-[#131722] dark:text-white sm:col-span-4"
                    >
                      <option value="">Своя позиція...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>

                    <input
                      required
                      value={item.name}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, name: e.target.value };
                        setItems(next);
                      }}
                      placeholder="Назва"
                      className="col-span-12 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white sm:col-span-3"
                    />

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={item.qty}
                      onChange={(e) => {
                        const q = Math.max(1, Number(e.target.value) || 1);
                        const next = [...items];
                        next[idx] = recalcDetailItem(
                          item,
                          item.selectedOptionIds,
                          item.dtfZones,
                          q
                        );
                        setItems(next);
                      }}
                      className="col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white sm:col-span-2"
                    />

                    <input
                      type="number"
                      step="0.01"
                      value={item.unit_price}
                      onChange={(e) => {
                        const numVal = Number(e.target.value) || 0;
                        const brandingOnlyPrice =
                          Number(
                            recalcDetailItem(
                              { ...item, base_price: 0 },
                              item.selectedOptionIds,
                              item.dtfZones
                            ).unit_price
                          ) || 0;
                        const next = [...items];
                        next[idx] = {
                          ...item,
                          unit_price: Number(e.target.value),
                          base_price: Math.max(
                            0,
                            Number((numVal - brandingOnlyPrice).toFixed(2))
                          ),
                        };
                        setItems(next);
                      }}
                      className="col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-white/10 dark:bg-white/5 dark:text-white sm:col-span-2"
                    />

                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      className="col-span-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 sm:col-span-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>

                    {/* Branding & Mockup Editor */}
                    <div className="col-span-12 space-y-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'dtf', label: 'DTF-друк' },
                            { id: 'embroidery', label: 'Вишивка' },
                            { id: 'sublimation', label: 'Сублімація' },
                            { id: 'none', label: 'Без брендування' },
                          ] as const
                        ).map((m) => {
                          const active =
                            (item.brandingMode === 'apparel' &&
                              item.apparelMethod === m.id) ||
                            (item.brandingMode === 'sublimation' &&
                              m.id === 'sublimation') ||
                            (item.brandingMode === 'none' && m.id === 'none');
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                const next = [...items];
                                const updatedMode: BrandingMode =
                                  m.id === 'dtf' || m.id === 'embroidery'
                                    ? 'apparel'
                                    : m.id;
                                const updatedMethod =
                                  m.id === 'embroidery' ? 'embroidery' : 'dtf';
                                next[idx] = recalcDetailItem(
                                  {
                                    ...item,
                                    brandingMode: updatedMode,
                                    apparelMethod: updatedMethod,
                                  },
                                  updatedMode === 'apparel'
                                    ? item.selectedOptionIds
                                    : [],
                                  updatedMode === 'apparel'
                                    ? item.dtfZones
                                    : []
                                );
                                setItems(next);
                              }}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${active
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                                }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>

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
                              <input
                                value={item.draftZone}
                                onChange={(e) => {
                                  const next = [...items];
                                  next[idx] = {
                                    ...item,
                                    draftZone: e.target.value,
                                  };
                                  setItems(next);
                                }}
                                placeholder="Зона"
                                className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-white/10 dark:bg-white/5 dark:text-white"
                              />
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
                                className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center text-[11px] dark:border-white/10 dark:bg-white/5 dark:text-white"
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
                                className="w-12 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center text-[11px] dark:border-white/10 dark:bg-white/5 dark:text-white"
                              />
                              <span>см</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const matched = item.draftZoneId
                                  ? printZones.find(
                                    (z) => z.id === item.draftZoneId
                                  )
                                  : printZones[0];
                                const zone: DtfZoneDraft = {
                                  printZoneId: matched?.id || null,
                                  zone: matched?.name || item.draftZone || 'Зона',
                                  widthCm: Math.max(1, Number(item.draftW) || 10),
                                  heightCm: Math.max(
                                    1,
                                    Number(item.draftH) || 10
                                  ),
                                };
                                const next = [...items];
                                next[idx] = recalcDetailItem(
                                  item,
                                  item.selectedOptionIds,
                                  [...item.dtfZones, zone]
                                );
                                setItems(next);
                              }}
                              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                            >
                              + Зона DTF
                            </button>

                            {item.dtfZones.map((z, zIdx) => (
                              <span
                                key={zIdx}
                                className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 shadow-2xs dark:bg-[#131722] dark:text-indigo-300"
                              >
                                {z.zone} ({z.widthCm}×{z.heightCm}см)
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...items];
                                    next[idx] = recalcDetailItem(
                                      item,
                                      item.selectedOptionIds,
                                      item.dtfZones.filter((_, i) => i !== zIdx)
                                    );
                                    setItems(next);
                                  }}
                                  className="text-slate-400 hover:text-red-500"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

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
                                  onClick={() => {
                                    const nextIds = active
                                      ? item.selectedOptionIds.filter(
                                        (id) => id !== opt.id
                                      )
                                      : [...item.selectedOptionIds, opt.id];
                                    const next = [...items];
                                    next[idx] = recalcDetailItem(item, nextIds);
                                    setItems(next);
                                  }}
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
                              if (f) handleDetailMockupUpload(idx, f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-white/10">
              <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                Разом: {totalAmount.toFixed(2)} {currencySymbol}
              </span>
              {canViewCost && (
                <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  Маржа: {(totalAmount - totalCost).toFixed(2)} {currencySymbol}
                </span>
              )}
            </div>
          </div>

          {/* Mockups Block */}
          <OrderMockupsSection
            items={items}
            activeMockupIdx={activeMockupIdx}
            onSetActiveMockupIdx={setActiveMockupIdx}
            dragOverMockupIdx={dragOverMockupIdx}
            onSetDragOverMockupIdx={setDragOverMockupIdx}
            uploadingMockupIdx={uploadingMockupIdx}
            onUploadMockups={handleDetailMockupUpload}
            onSaveItemMockups={saveItemMockups}
            mockupUrlDrafts={mockupUrlDrafts}
            onChangeMockupUrlDraft={(idx, val) =>
              setMockupUrlDrafts((prev) => ({ ...prev, [idx]: val }))
            }
            failedMockupPreviews={failedMockupPreviews}
            onMarkPreviewFailed={(url) =>
              setFailedMockupPreviews((prev) => ({ ...prev, [url]: true }))
            }
          />

          {/* Delivery & Warehouse */}
          <OrderDeliverySection
            primaryColor={org.primary_color}
            inputCls={inputCls}
            order={order}
            warehouses={warehouses}
            warehouseId={warehouseId}
            onChangeWarehouseId={setWarehouseId}
            ttn={ttn}
            onChangeTtn={setTtn}
            deliveryCity={deliveryCity}
            onChangeDeliveryCity={setDeliveryCity}
            deliveryWarehouse={deliveryWarehouse}
            onChangeDeliveryWarehouse={setDeliveryWarehouse}
            notes={notes}
            onChangeNotes={setNotes}
            isEditingDelivery={isEditingDelivery}
            onSetIsEditingDelivery={setIsEditingDelivery}
            isEditingItems={isEditingItems}
            saving={saving}
            savedMsg={savedMsg}
            npCityRef={npCityRef}
            npWarehouseRef={npWarehouseRef}
            onClearNpCity={() => {
              setNpCityRef('');
              setNpWarehouseRef('');
              setNpWarehouses([]);
            }}
            onClearNpWarehouse={() => setNpWarehouseRef('')}
            onPickNpCity={(c) => {
              setDeliveryCity(c.Present);
              setNpCityRef(c.DeliveryCity);
              setNpWarehouseRef('');
              setNpWarehouses([]);
              setNpCities([]);
              handleSearchNpWarehouses(c.DeliveryCity);
            }}
            onPickNpWarehouse={(w) => {
              setDeliveryWarehouse(w.Description);
              setNpWarehouseRef(w.Ref);
              setNpWarehouses([]);
            }}
            npSearching={npSearching}
            npWhSearching={npWhSearching}
            npCities={npCities}
            npWarehouses={npWarehouses}
            creatingTtn={creatingTtn}
            onSearchNpCity={handleSearchNpCity}
            onSearchNpWarehouses={handleSearchNpWarehouses}
            onCreateTtn={handleCreateTtn}
          />
        </form>

        {/* RIGHT COL: DEADLINE + CLIENT + CASHFLOW */}
        <OrderSidebarPanels
          orgId={org.id}
          orgSlug={org.slug}
          inputCls={inputCls}
          order={order}
          deadline={deadline}
          savingDeadline={savingDeadline}
          onQuickDeadline={handleQuickDeadline}
          canCashflow={canCashflow}
          totalAmount={totalAmount}
          totalPaid={totalPaid}
          remaining={remaining}
          currencySymbol={currencySymbol}
          paying={paying}
          onRecordPayment={handleRecordPayment}
          auditLogs={auditLogs}
        />
      </div>

      {/* Stage Change Confirmation Modal */}
      <StageConfirmModal
        pendingStage={pendingStage}
        statuses={statuses}
        statusId={statusId}
        orderNumber={order.order_number}
        hasAnyMockup={items.some(
          (i) => i.mockupUrls.length > 0 || Boolean(i.mockupUrl.trim())
        )}
        deadline={deadline}
        modalDeadline={modalDeadline}
        onChangeDeadline={setModalDeadline}
        changingStage={changingStage}
        primaryColor={org.primary_color}
        onClose={() => setPendingStage(null)}
        onConfirm={handleStatusChange}
      />

      {/* Delete Order In-App Modal */}
      <DeleteOrderModal
        open={deleteModalOpen}
        orderNumber={order.order_number}
        deletingOrder={deletingOrder}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteOrder}
      />

      <InvoiceChoiceModal
        open={invoiceChoiceOpen}
        orgSlug={org.slug}
        primaryColor={org.primary_color}
        orderId={order.id}
        orderNumber={order.order_number}
        onClose={() => setInvoiceChoiceOpen(false)}
      />
    </div>
  );
}
