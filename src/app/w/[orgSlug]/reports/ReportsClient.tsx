'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Download,
  Factory,
  Layers,
  PhoneCall,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { Organization } from '@/types/crm';

interface OrderRow {
  id: string;
  order_number: number;
  status_id: string | null;
  client_id: string | null;
  source_name: string;
  total_amount: number;
  total_cost: number | null;
  production_status: 'pending' | 'in_progress' | 'done' | null;
  production_started_at: string | null;
  production_finished_at: string | null;
  deadline: string | null;
  created_at: string;
}

interface StatusRow {
  id: string;
  name: string;
  slug: string;
  color: string;
  position: number;
  is_final: boolean;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string | null;
  name: string;
  qty: number;
  unit_price: number;
  unit_cost: number | null;
  branding_method: string | null;
}

interface CashflowRow {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string | null;
  order_id: string | null;
  comment: string | null;
  occurred_at: string | null;
  created_at: string;
}

interface ClientRow {
  id: string;
  contact_person: string;
  company_name: string | null;
  segment: string | null;
  created_at: string;
}

interface ProductRow {
  id: string;
  name: string;
  category: string | null;
  sale_price: number;
  cost_price: number | null;
}

interface CampaignRow {
  id: string;
  name: string;
  category: string | null;
  created_at: string;
}

interface LeadRow {
  id: string;
  campaign_id: string;
  category: string | null;
  status: string;
  assigned_to: string | null;
  last_called_by: string | null;
  last_called_at: string | null;
  converted_client_id: string | null;
  created_at: string;
}

interface MemberRow {
  userId: string;
  name: string;
  role: string;
}

interface Props {
  org: Organization;
  canViewCost: boolean;
  orders: OrderRow[];
  statuses: StatusRow[];
  orderItems: OrderItemRow[];
  transactions: CashflowRow[];
  clients: ClientRow[];
  products: ProductRow[];
  campaigns: CampaignRow[];
  leads: LeadRow[];
  members: MemberRow[];
}

type PeriodPreset =
  | '7d'
  | '14d'
  | '30d'
  | 'this_month'
  | 'last_month'
  | '90d'
  | '365d'
  | 'all'
  | 'custom';

type ReportTab = 'finance' | 'clients' | 'products' | 'pipeline' | 'comms';

function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isCancelledStatus(s: StatusRow | undefined): boolean {
  if (!s) return false;
  const slug = (s.slug || '').toLowerCase();
  const name = (s.name || '').toLowerCase();
  return (
    slug === 'cancelled' ||
    slug === 'canceled' ||
    name.includes('скасов') ||
    name.includes('відмін')
  );
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    '\uFEFF' + headers.map(escape).join(';'),
    ...rows.map((r) => r.map(escape).join(';')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsClient({
  org,
  canViewCost,
  orders,
  statuses,
  orderItems,
  transactions,
  clients,
  products,
  campaigns,
  leads,
  members,
}: Props) {
  const currency =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const [tab, setTab] = useState<ReportTab>('finance');
  const [preset, setPreset] = useState<PeriodPreset>('30d');
  const [excludeCancelled, setExcludeCancelled] = useState(true);
  const [segmentFilter, setSegmentFilter] = useState<string>('all');

  const today = useMemo(() => new Date(), []);
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return toDateInput(d);
  });
  const [customTo, setCustomTo] = useState(() => toDateInput(new Date()));

  const statusMap = useMemo(
    () => new Map(statuses.map((s) => [s.id, s])),
    [statuses]
  );
  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients]
  );
  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );
  const campaignMap = useMemo(
    () => new Map(campaigns.map((c) => [c.id, c])),
    [campaigns]
  );

  const availableSegments = useMemo(() => {
    return Array.from(
      new Set(
        clients
          .map((c) => c.segment?.trim())
          .filter((s): s is string => Boolean(s))
      )
    ).sort((a, b) => a.localeCompare(b, 'uk'));
  }, [clients]);

  const { rangeStart, rangeEnd } = useMemo(() => {
    const now = new Date(today);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);

    if (preset === 'all') {
      return { rangeStart: null as Date | null, rangeEnd: null as Date | null };
    }
    if (preset === 'custom') {
      const s = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const e = customTo ? new Date(`${customTo}T23:59:59.999`) : null;
      return { rangeStart: s, rangeEnd: e };
    }
    if (preset === 'this_month') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { rangeStart: s, rangeEnd: end };
    }
    if (preset === 'last_month') {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { rangeStart: s, rangeEnd: e };
    }
    const days =
      preset === '7d'
        ? 7
        : preset === '14d'
          ? 14
          : preset === '30d'
            ? 30
            : preset === '90d'
              ? 90
              : 365;
    const s = new Date(now);
    s.setDate(s.getDate() - (days - 1));
    s.setHours(0, 0, 0, 0);
    return { rangeStart: s, rangeEnd: end };
  }, [preset, customFrom, customTo, today]);

  function inPeriod(iso: string | null | undefined): boolean {
    if (!iso) return false;
    if (!rangeStart && !rangeEnd) return true;
    const t = new Date(iso).getTime();
    if (rangeStart && t < rangeStart.getTime()) return false;
    if (rangeEnd && t > rangeEnd.getTime()) return false;
    return true;
  }

  // Payments per order (all time, so receivables are accurate even if order was created earlier)
  const paidByOrder = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'income' && tx.order_id) {
        map.set(tx.order_id, (map.get(tx.order_id) || 0) + Number(tx.amount || 0));
      }
    }
    return map;
  }, [transactions]);

  // Item cost fallback if order.total_cost is 0/null
  const itemsCostByOrder = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of orderItems) {
      const c = Number(it.unit_cost || 0) * Number(it.qty || 1);
      map.set(it.order_id, (map.get(it.order_id) || 0) + c);
    }
    return map;
  }, [orderItems]);

  function getOrderCost(o: OrderRow): number {
    const explicit = Number(o.total_cost || 0);
    if (explicit > 0) return explicit;
    return itemsCostByOrder.get(o.id) || 0;
  }

  // Filter orders by period & segment
  const periodOrdersAll = useMemo(() => {
    return orders.filter((o) => {
      if (!inPeriod(o.created_at)) return false;
      if (segmentFilter !== 'all') {
        const seg = o.client_id ? clientMap.get(o.client_id)?.segment?.trim() : null;
        if (segmentFilter === '__empty__') return !seg;
        return seg === segmentFilter;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, rangeStart, rangeEnd, segmentFilter, clientMap]);

  const cancelledOrders = useMemo(
    () =>
      periodOrdersAll.filter((o) =>
        isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
      ),
    [periodOrdersAll, statusMap]
  );

  const activeOrders = useMemo(() => {
    if (!excludeCancelled) return periodOrdersAll;
    return periodOrdersAll.filter(
      (o) => !isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
    );
  }, [periodOrdersAll, excludeCancelled, statusMap]);

  const activeOrderIds = useMemo(
    () => new Set(activeOrders.map((o) => o.id)),
    [activeOrders]
  );

  // Cashflow in period
  const periodTransactions = useMemo(
    () => transactions.filter((tx) => inPeriod(tx.occurred_at || tx.created_at)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions, rangeStart, rangeEnd]
  );

  // 1. FINANCE & P&L METRICS
  const financeMetrics = useMemo(() => {
    const revenue = activeOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const cost = activeOrders.reduce((s, o) => s + getOrderCost(o), 0);
    const grossMargin = revenue - cost;
    const marginPct = revenue > 0 ? Math.round((grossMargin / revenue) * 100) : 0;
    const avgCheck = activeOrders.length > 0 ? revenue / activeOrders.length : 0;

    let receivables = 0;
    for (const o of activeOrders) {
      const amt = Number(o.total_amount || 0);
      const paid = paidByOrder.get(o.id) || 0;
      if (amt > paid) receivables += amt - paid;
    }

    const cashIn = periodTransactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const cashOut = periodTransactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const netProfit = grossMargin - cashOut;

    const cancelledSum = cancelledOrders.reduce(
      (s, o) => s + Number(o.total_amount || 0),
      0
    );

    // By source
    const bySource = new Map<
      string,
      { count: number; revenue: number; cost: number }
    >();
    for (const o of activeOrders) {
      const src = o.source_name?.trim() || 'CRM';
      const cur = bySource.get(src) || { count: 0, revenue: 0, cost: 0 };
      cur.count += 1;
      cur.revenue += Number(o.total_amount || 0);
      cur.cost += getOrderCost(o);
      bySource.set(src, cur);
    }

    // Expenses by category
    const expenseByCat = new Map<string, number>();
    for (const t of periodTransactions) {
      if (t.type !== 'expense') continue;
      const cat = t.category?.trim() || 'Інші витрати';
      expenseByCat.set(cat, (expenseByCat.get(cat) || 0) + Number(t.amount || 0));
    }

    // Daily trend
    const dailyMap = new Map<string, { revenue: number; cost: number; margin: number; count: number }>();
    for (const o of activeOrders) {
      const key = new Date(o.created_at).toISOString().slice(0, 10);
      const cur = dailyMap.get(key) || { revenue: 0, cost: 0, margin: 0, count: 0 };
      const amt = Number(o.total_amount || 0);
      const c = getOrderCost(o);
      cur.revenue += amt;
      cur.cost += c;
      cur.margin += amt - c;
      cur.count += 1;
      dailyMap.set(key, cur);
    }
    const dailySeries = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-45)
      .map(([date, val]) => ({
        date,
        label: new Date(`${date}T00:00:00`).toLocaleDateString('uk-UA', {
          day: '2-digit',
          month: '2-digit',
        }),
        ...val,
      }));

    return {
      revenue,
      cost,
      grossMargin,
      marginPct,
      avgCheck,
      receivables,
      cashIn,
      cashOut,
      netProfit,
      cancelledCount: cancelledOrders.length,
      cancelledSum,
      sources: Array.from(bySource.entries()).sort((a, b) => b[1].revenue - a[1].revenue),
      expenses: Array.from(expenseByCat.entries()).sort((a, b) => b[1] - a[1]),
      dailySeries,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrders, cancelledOrders, periodTransactions, paidByOrder]);

  // 2. CLIENTS & AUDIENCE SEGMENTS
  const clientMetrics = useMemo(() => {
    const ordersByClientAllTime = new Map<string, number>();
    for (const o of orders) {
      if (!o.client_id) continue;
      const st = o.status_id ? statusMap.get(o.status_id) : undefined;
      if (excludeCancelled && isCancelledStatus(st)) continue;
      ordersByClientAllTime.set(
        o.client_id,
        (ordersByClientAllTime.get(o.client_id) || 0) + 1
      );
    }

    const byClient = new Map<
      string,
      {
        client: ClientRow;
        ordersCount: number;
        revenue: number;
        cost: number;
        debt: number;
      }
    >();

    for (const o of activeOrders) {
      if (!o.client_id) continue;
      const c = clientMap.get(o.client_id);
      if (!c) continue;
      const cur = byClient.get(c.id) || {
        client: c,
        ordersCount: 0,
        revenue: 0,
        cost: 0,
        debt: 0,
      };
      const amt = Number(o.total_amount || 0);
      const paid = paidByOrder.get(o.id) || 0;
      cur.ordersCount += 1;
      cur.revenue += amt;
      cur.cost += getOrderCost(o);
      if (amt > paid) cur.debt += amt - paid;
      byClient.set(c.id, cur);
    }

    // Group by segment
    const segMap = new Map<
      string,
      {
        clientsTotal: number;
        activeClients: number;
        repeatClients: number;
        ordersCount: number;
        revenue: number;
        cost: number;
        debt: number;
      }
    >();

    for (const c of clients) {
      const seg = c.segment?.trim() || 'Без групи';
      const cur = segMap.get(seg) || {
        clientsTotal: 0,
        activeClients: 0,
        repeatClients: 0,
        ordersCount: 0,
        revenue: 0,
        cost: 0,
        debt: 0,
      };
      cur.clientsTotal += 1;
      if ((ordersByClientAllTime.get(c.id) || 0) >= 2) {
        cur.repeatClients += 1;
      }
      segMap.set(seg, cur);
    }

    for (const entry of byClient.values()) {
      const seg = entry.client.segment?.trim() || 'Без групи';
      const cur = segMap.get(seg);
      if (!cur) continue;
      cur.activeClients += 1;
      cur.ordersCount += entry.ordersCount;
      cur.revenue += entry.revenue;
      cur.cost += entry.cost;
      cur.debt += entry.debt;
    }

    let newClientsCount = 0;
    let repeatClientsCount = 0;
    for (const entry of byClient.values()) {
      if ((ordersByClientAllTime.get(entry.client.id) || 0) >= 2) {
        repeatClientsCount += 1;
      } else {
        newClientsCount += 1;
      }
    }

    return {
      segments: Array.from(segMap.entries()).sort((a, b) => b[1].revenue - a[1].revenue),
      topClients: Array.from(byClient.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 30),
      newClientsCount,
      repeatClientsCount,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, activeOrders, clients, clientMap, statusMap, excludeCancelled, paidByOrder]);

  // 3. PRODUCTS & BRANDING
  const productMetrics = useMemo(() => {
    const activeItems = orderItems.filter((it) => activeOrderIds.has(it.order_id));
    const totalItemRev = activeItems.reduce(
      (s, it) => s + Number(it.unit_price || 0) * Number(it.qty || 1),
      0
    );

    const byProduct = new Map<
      string,
      {
        name: string;
        category: string;
        qty: number;
        ordersSet: Set<string>;
        revenue: number;
        cost: number;
      }
    >();

    const byBranding = new Map<
      string,
      { count: number; qty: number; revenue: number; cost: number }
    >();

    for (const it of activeItems) {
      const prod = it.product_id ? productMap.get(it.product_id) : undefined;
      const key = it.product_id || it.name.trim().toLowerCase();
      const q = Number(it.qty || 1);
      const rev = Number(it.unit_price || 0) * q;
      const cost = Number(it.unit_cost || 0) * q;

      const cur = byProduct.get(key) || {
        name: prod?.name || it.name,
        category: prod?.category?.trim() || 'Інше',
        qty: 0,
        ordersSet: new Set<string>(),
        revenue: 0,
        cost: 0,
      };
      cur.qty += q;
      cur.ordersSet.add(it.order_id);
      cur.revenue += rev;
      cur.cost += cost;
      byProduct.set(key, cur);

      const method =
        it.branding_method === 'dtf'
          ? 'DTF-друк'
          : it.branding_method === 'embroidery'
            ? 'Вишивка'
            : it.branding_method === 'sublimation'
              ? 'Сублімація'
              : 'Без брендування';
      const bCur = byBranding.get(method) || { count: 0, qty: 0, revenue: 0, cost: 0 };
      bCur.count += 1;
      bCur.qty += q;
      bCur.revenue += rev;
      bCur.cost += cost;
      byBranding.set(method, bCur);
    }

    return {
      totalItemRev,
      topProducts: Array.from(byProduct.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 40),
      brandings: Array.from(byBranding.entries()).sort((a, b) => b[1].revenue - a[1].revenue),
    };
  }, [orderItems, activeOrderIds, productMap]);

  // 4. PIPELINE & PRODUCTION
  const pipelineMetrics = useMemo(() => {
    const byStatus = statuses.map((st) => {
      const list = periodOrdersAll.filter((o) => o.status_id === st.id);
      const sum = list.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      return { status: st, count: list.length, sum };
    });

    const prodPending = activeOrders.filter((o) => o.production_status === 'pending').length;
    const prodInProgress = activeOrders.filter((o) => o.production_status === 'in_progress').length;
    const prodDone = activeOrders.filter((o) => o.production_status === 'done').length;

    const nowMs = today.getTime();
    const overdue = activeOrders.filter((o) => {
      if (!o.deadline) return false;
      const st = o.status_id ? statusMap.get(o.status_id) : undefined;
      if (st?.is_final) return false;
      return new Date(`${o.deadline}T23:59:59`).getTime() < nowMs;
    }).length;

    let durationSumHrs = 0;
    let durationCount = 0;
    for (const o of activeOrders) {
      if (o.production_started_at && o.production_finished_at) {
        const diff =
          new Date(o.production_finished_at).getTime() -
          new Date(o.production_started_at).getTime();
        if (diff > 0) {
          durationSumHrs += diff / 3600000;
          durationCount += 1;
        }
      }
    }
    const avgProdHours = durationCount > 0 ? durationSumHrs / durationCount : null;

    return {
      byStatus,
      prodPending,
      prodInProgress,
      prodDone,
      overdue,
      avgProdHours,
    };
  }, [statuses, periodOrdersAll, activeOrders, statusMap, today]);

  // 5. COMMUNICATIONS & MANAGERS
  const commsMetrics = useMemo(() => {
    const periodLeads = leads.filter((l) => inPeriod(l.created_at));

    const byCategory = new Map<
      string,
      { total: number; processed: number; interested: number; converted: number }
    >();
    for (const l of periodLeads) {
      const cat =
        l.category?.trim() ||
        campaignMap.get(l.campaign_id)?.category?.trim() ||
        'Без категорії';
      const cur = byCategory.get(cat) || {
        total: 0,
        processed: 0,
        interested: 0,
        converted: 0,
      };
      cur.total += 1;
      if (l.status !== 'new') cur.processed += 1;
      if (l.status === 'interested') cur.interested += 1;
      if (l.status === 'converted') cur.converted += 1;
      byCategory.set(cat, cur);
    }

    const byManager = members.map((m) => {
      const assigned = periodLeads.filter((l) => l.assigned_to === m.userId).length;
      const called = periodLeads.filter((l) => l.last_called_by === m.userId);
      const interested = called.filter((l) => l.status === 'interested').length;
      const converted = called.filter((l) => l.status === 'converted').length;
      const conv =
        called.length > 0
          ? Math.round(((interested + converted) / called.length) * 100)
          : 0;
      return {
        ...m,
        assigned,
        called: called.length,
        interested,
        converted,
        conv,
      };
    });

    return {
      totalLeads: periodLeads.length,
      categories: Array.from(byCategory.entries()).sort((a, b) => b[1].total - a[1].total),
      managers: byManager.sort((a, b) => b.called - a.called),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, members, campaignMap, rangeStart, rangeEnd]);

  function handleExportCsv() {
    if (tab === 'finance') {
      downloadCsv(
        `report-finance-${preset}.csv`,
        ['Джерело', 'Замовлень', 'Виручка', 'Собівартість', 'Маржа'],
        financeMetrics.sources.map(([src, s]) => [
          src,
          s.count,
          s.revenue.toFixed(2),
          s.cost.toFixed(2),
          (s.revenue - s.cost).toFixed(2),
        ])
      );
    } else if (tab === 'clients') {
      downloadCsv(
        `report-segments-${preset}.csv`,
        ['Аудиторія', 'Усього клієнтів', 'Активних', 'Замовлень', 'Виручка', 'Маржа', 'Борг'],
        clientMetrics.segments.map(([seg, s]) => [
          seg,
          s.clientsTotal,
          s.activeClients,
          s.ordersCount,
          s.revenue.toFixed(2),
          (s.revenue - s.cost).toFixed(2),
          s.debt.toFixed(2),
        ])
      );
    } else if (tab === 'products') {
      downloadCsv(
        `report-products-${preset}.csv`,
        ['Товар', 'Категорія', 'Шт', 'Замовлень', 'Виручка', 'Собівартість', 'Маржа'],
        productMetrics.topProducts.map((p) => [
          p.name,
          p.category,
          p.qty,
          p.ordersSet.size,
          p.revenue.toFixed(2),
          p.cost.toFixed(2),
          (p.revenue - p.cost).toFixed(2),
        ])
      );
    } else if (tab === 'pipeline') {
      downloadCsv(
        `report-pipeline-${preset}.csv`,
        ['Етап', 'Замовлень', 'Сума'],
        pipelineMetrics.byStatus.map((s) => [s.status.name, s.count, s.sum.toFixed(2)])
      );
    } else {
      downloadCsv(
        `report-comms-${preset}.csv`,
        ['Категорія', 'Усього', 'Опрацьовано', 'Цікавить', 'Клієнти'],
        commsMetrics.categories.map(([cat, c]) => [
          cat,
          c.total,
          c.processed,
          c.interested,
          c.converted,
        ])
      );
    }
  }

  const fmt = (n: number) =>
    n.toLocaleString('uk-UA', { maximumFractionDigits: 0 });

  const maxDailyRev = Math.max(
    ...financeMetrics.dailySeries.map((d) => d.revenue),
    1
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: org.primary_color }}
          >
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Звіти та аналітика
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Повна аналітика компанії: P&L, аудиторії клієнтів, маржинальність товарів, воронка та дзвінки
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="ios-glass inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-white dark:text-slate-200"
        >
          <Download className="h-3.5 w-3.5 text-indigo-500" />
          Експорт CSV
        </button>
      </div>

      {/* Filters Bar */}
      <div className="ios-glass space-y-3 rounded-[26px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['7d', '7 днів'],
                ['14d', '14 днів'],
                ['30d', '30 днів'],
                ['this_month', 'Цей місяць'],
                ['last_month', 'Минулий місяць'],
                ['90d', 'Квартал'],
                ['365d', 'Рік'],
                ['all', 'Увесь час'],
                ['custom', 'Період'],
              ] as Array<[PeriodPreset, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  preset === key
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white/60 text-slate-600 hover:bg-white dark:bg-white/5 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none dark:border-white/10 dark:bg-[#131722] dark:text-slate-200"
            >
              <option value="all">Усі аудиторії клієнтів</option>
              {availableSegments.map((s) => (
                <option key={s} value={s}>
                  Аудиторія: {s}
                </option>
              ))}
              <option value="__empty__">Без групи</option>
            </select>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/60 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-white/5 dark:text-slate-200">
              <input
                type="checkbox"
                checked={excludeCancelled}
                onChange={(e) => setExcludeCancelled(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-indigo-600"
              />
              Виключати скасовані
            </label>
          </div>
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/60 pt-2.5 text-xs dark:border-white/10">
            <span className="font-semibold text-slate-500">Діапазон:</span>
            <input
              type="date"
              value={customFrom}
              max={customTo}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold dark:border-white/10 dark:bg-[#131722] dark:text-white"
            />
            <span className="text-slate-400">—</span>
            <input
              type="date"
              value={customTo}
              min={customFrom}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold dark:border-white/10 dark:bg-[#131722] dark:text-white"
            />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['finance', 'Фінанси та P&L', Wallet],
            ['clients', 'Клієнти та Аудиторії', Users],
            ['products', 'Товари та Брендування', ShoppingBag],
            ['pipeline', 'Воронка та Виробництво', Factory],
            ['comms', 'Комунікації та Менеджери', PhoneCall],
          ] as Array<[ReportTab, string, typeof Wallet]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold transition ${
              tab === id
                ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                : 'ios-glass text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: FINANCE & P&L */}
      {tab === 'finance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Виручка (замовл.)
              </p>
              <p className="mt-1 font-mono text-xl font-black text-slate-900 dark:text-white">
                {fmt(financeMetrics.revenue)} {currency}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {activeOrders.length} замовл. • сер. {fmt(financeMetrics.avgCheck)} {currency}
              </p>
            </div>

            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Отримано в касу
              </p>
              <p className="mt-1 font-mono text-xl font-black text-emerald-600 dark:text-emerald-400">
                {fmt(financeMetrics.cashIn)} {currency}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Реальні надходження
              </p>
            </div>

            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Дебіторка (борг)
              </p>
              <p className="mt-1 font-mono text-xl font-black text-amber-600 dark:text-amber-400">
                {fmt(financeMetrics.receivables)} {currency}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Неоплачений залишок
              </p>
            </div>

            {canViewCost && (
              <>
                <div className="ios-glass rounded-[22px] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Собівартість
                  </p>
                  <p className="mt-1 font-mono text-xl font-black text-slate-700 dark:text-slate-200">
                    {fmt(financeMetrics.cost)} {currency}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    По товарах і нанесенню
                  </p>
                </div>

                <div className="ios-glass rounded-[22px] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Валова маржа
                  </p>
                  <p className="mt-1 font-mono text-xl font-black text-indigo-600 dark:text-indigo-400">
                    {fmt(financeMetrics.grossMargin)} {currency}
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-indigo-500">
                    {financeMetrics.marginPct}% рентабельність
                  </p>
                </div>

                <div className="ios-glass rounded-[22px] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Чистий прибуток
                  </p>
                  <p
                    className={`mt-1 font-mono text-xl font-black ${
                      financeMetrics.netProfit >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {fmt(financeMetrics.netProfit)} {currency}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Витрати каси: {fmt(financeMetrics.cashOut)} {currency}
                  </p>
                </div>
              </>
            )}
          </div>

          {financeMetrics.cancelledCount > 0 && excludeCancelled && (
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
              Скасовано за період: <strong>{financeMetrics.cancelledCount}</strong> замовл. на суму{' '}
              <strong>{fmt(financeMetrics.cancelledSum)} {currency}</strong> — виключено з виручки та маржі для точності звіту.
            </div>
          )}

          {/* Daily Trend Bar Chart */}
          <div className="ios-glass rounded-[26px] p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <TrendingUp className="h-4 w-4 text-indigo-500" />
              Динаміка виручки та маржі по днях
            </h3>
            {financeMetrics.dailySeries.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Немає замовлень за обраний період.
              </p>
            ) : (
              <div className="flex h-44 items-end gap-1.5 overflow-x-auto pb-2">
                {financeMetrics.dailySeries.map((d) => {
                  const revH = Math.max(4, Math.round((d.revenue / maxDailyRev) * 140));
                  const marginH =
                    canViewCost && d.margin > 0
                      ? Math.max(2, Math.round((d.margin / maxDailyRev) * 140))
                      : 0;
                  return (
                    <div
                      key={d.date}
                      className="group flex min-w-[26px] flex-1 flex-col items-center justify-end gap-1"
                      title={`${d.label}: Виручка ${fmt(d.revenue)}${currency} • Маржа ${fmt(d.margin)}${currency} (${d.count} зам.)`}
                    >
                      <div className="relative flex w-full max-w-[28px] items-end justify-center gap-0.5">
                        <div
                          className="w-full rounded-t-md bg-indigo-500/80 transition group-hover:bg-indigo-600"
                          style={{ height: `${revH}px` }}
                        />
                        {canViewCost && marginH > 0 && (
                          <div
                            className="w-1/2 rounded-t-md bg-emerald-500/85"
                            style={{ height: `${marginH}px` }}
                          />
                        )}
                      </div>
                      <span className="text-[9px] font-medium text-slate-400">
                        {d.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Sources */}
            <div className="ios-glass overflow-hidden rounded-[26px] p-5">
              <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
                Продажі по джерелах
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                      <th className="py-2">Джерело</th>
                      <th className="py-2 text-right">Замовл.</th>
                      <th className="py-2 text-right">Виручка</th>
                      {canViewCost && <th className="py-2 text-right">Маржа</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                    {financeMetrics.sources.map(([src, s]) => (
                      <tr key={src}>
                        <td className="py-2.5 font-bold text-slate-800 dark:text-slate-100">
                          {src}
                        </td>
                        <td className="py-2.5 text-right font-mono">{s.count}</td>
                        <td className="py-2.5 text-right font-mono font-bold">
                          {fmt(s.revenue)} {currency}
                        </td>
                        {canViewCost && (
                          <td className="py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {fmt(s.revenue - s.cost)} {currency}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Cashflow Expenses */}
            <div className="ios-glass overflow-hidden rounded-[26px] p-5">
              <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
                Операційні витрати (Каса)
              </h3>
              {financeMetrics.expenses.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Немає витрат у Касі за обраний період.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                        <th className="py-2">Категорія витрат</th>
                        <th className="py-2 text-right">Сума</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                      {financeMetrics.expenses.map(([cat, amt]) => (
                        <tr key={cat}>
                          <td className="py-2.5 font-bold text-slate-800 dark:text-slate-100">
                            {cat}
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                            -{fmt(amt)} {currency}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CLIENTS & AUDIENCE SEGMENTS */}
      {tab === 'clients' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Усього клієнтів у базі
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-slate-900 dark:text-white">
                {clients.length}
              </p>
            </div>
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Нові покупці (період)
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-indigo-600 dark:text-indigo-400">
                {clientMetrics.newClientsCount}
              </p>
            </div>
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Повторні покупці
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {clientMetrics.repeatClientsCount}
              </p>
            </div>
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Аудиторій / Груп
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-slate-900 dark:text-white">
                {availableSegments.length}
              </p>
            </div>
          </div>

          <div className="ios-glass overflow-hidden rounded-[26px] p-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              Аналітика по групах / аудиторіях клієнтів
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                    <th className="py-2 pr-3">Група / Аудиторія</th>
                    <th className="py-2 px-2 text-right">Клієнтів</th>
                    <th className="py-2 px-2 text-right">Повторних</th>
                    <th className="py-2 px-2 text-right">Замовлень</th>
                    <th className="py-2 px-2 text-right">Виручка</th>
                    <th className="py-2 px-2 text-right">Сер. чек</th>
                    {canViewCost && <th className="py-2 px-2 text-right">Маржа</th>}
                    <th className="py-2 pl-2 text-right">Борг</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                  {clientMetrics.segments.map(([seg, s]) => {
                    const avg = s.ordersCount > 0 ? s.revenue / s.ordersCount : 0;
                    return (
                      <tr key={seg}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                          {seg}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">{s.clientsTotal}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-indigo-600 dark:text-indigo-400">
                          {s.repeatClients}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">{s.ordersCount}</td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold">
                          {fmt(s.revenue)} {currency}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">
                          {fmt(avg)} {currency}
                        </td>
                        {canViewCost && (
                          <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {fmt(s.revenue - s.cost)} {currency}
                          </td>
                        )}
                        <td className="py-2.5 pl-2 text-right font-mono text-amber-600 dark:text-amber-400">
                          {fmt(s.debt)} {currency}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ios-glass overflow-hidden rounded-[26px] p-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              Топ-30 клієнтів за виручкою
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                    <th className="py-2 pr-3">Клієнт</th>
                    <th className="py-2 px-2">Група</th>
                    <th className="py-2 px-2 text-right">Замовл.</th>
                    <th className="py-2 px-2 text-right">Виручка</th>
                    {canViewCost && <th className="py-2 px-2 text-right">Маржа</th>}
                    <th className="py-2 pl-2 text-right">Дебіторка</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                  {clientMetrics.topClients.map((row) => (
                    <tr key={row.client.id}>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/w/${org.slug}/clients/${row.client.id}`}
                          className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {row.client.company_name || row.client.contact_person}
                        </Link>
                      </td>
                      <td className="py-2.5 px-2 text-slate-500">
                        {row.client.segment || '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">{row.ordersCount}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold">
                        {fmt(row.revenue)} {currency}
                      </td>
                      {canViewCost && (
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {fmt(row.revenue - row.cost)} {currency}
                        </td>
                      )}
                      <td className="py-2.5 pl-2 text-right font-mono text-amber-600">
                        {row.debt > 0 ? `${fmt(row.debt)} ${currency}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRODUCTS & BRANDING */}
      {tab === 'products' && (
        <div className="space-y-5">
          <div className="ios-glass overflow-hidden rounded-[26px] p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Layers className="h-4 w-4 text-indigo-500" />
              Розбивка за типом нанесення / брендування
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {productMetrics.brandings.map(([method, b]) => (
                <div
                  key={method}
                  className="rounded-2xl border border-white/70 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/5"
                >
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {method}
                  </p>
                  <p className="mt-1 font-mono text-lg font-black text-indigo-600 dark:text-indigo-400">
                    {fmt(b.revenue)} {currency}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {b.qty} шт • маржа {fmt(b.revenue - b.cost)} {currency}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="ios-glass overflow-hidden rounded-[26px] p-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              ABC-аналіз товарів і позицій (Топ-40)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                    <th className="py-2 pr-3">Товар / Позиція</th>
                    <th className="py-2 px-2">Категорія</th>
                    <th className="py-2 px-2 text-right">Шт</th>
                    <th className="py-2 px-2 text-right">Замовл.</th>
                    <th className="py-2 px-2 text-right">Виручка</th>
                    <th className="py-2 px-2 text-right">Частка %</th>
                    {canViewCost && (
                      <>
                        <th className="py-2 px-2 text-right">Собів.</th>
                        <th className="py-2 pl-2 text-right">Маржа</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                  {productMetrics.topProducts.map((p) => {
                    const share =
                      productMetrics.totalItemRev > 0
                        ? ((p.revenue / productMetrics.totalItemRev) * 100).toFixed(1)
                        : '0';
                    const margin = p.revenue - p.cost;
                    return (
                      <tr key={`${p.name}-${p.category}`}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                          {p.name}
                        </td>
                        <td className="py-2.5 px-2 text-slate-500">{p.category}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{p.qty}</td>
                        <td className="py-2.5 px-2 text-right font-mono">
                          {p.ordersSet.size}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold">
                          {fmt(p.revenue)} {currency}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-indigo-600 dark:text-indigo-400">
                          {share}%
                        </td>
                        {canViewCost && (
                          <>
                            <td className="py-2.5 px-2 text-right font-mono">
                              {fmt(p.cost)} {currency}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {fmt(margin)} {currency}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PIPELINE & PRODUCTION */}
      {tab === 'pipeline' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Очікують виробництва
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-amber-600">
                {pipelineMetrics.prodPending}
              </p>
            </div>
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                У роботі в цеху
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-indigo-600">
                {pipelineMetrics.prodInProgress}
              </p>
            </div>
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Вироблено
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-emerald-600">
                {pipelineMetrics.prodDone}
              </p>
            </div>
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Прострочені дедлайни
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-rose-600">
                {pipelineMetrics.overdue}
              </p>
            </div>
            <div className="ios-glass rounded-[22px] p-4">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                Сер. час виробництва
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-slate-900 dark:text-white">
                {pipelineMetrics.avgProdHours !== null
                  ? `${pipelineMetrics.avgProdHours.toFixed(1)} год`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="ios-glass overflow-hidden rounded-[26px] p-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              Воронка по етапах замовлень
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                    <th className="py-2 pr-3">Етап</th>
                    <th className="py-2 px-3 text-right">Кількість замовлень</th>
                    <th className="py-2 pl-3 text-right">Сума</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                  {pipelineMetrics.byStatus.map((row) => (
                    <tr key={row.status.id}>
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: row.status.color }}
                          />
                          {row.status.name}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {row.count}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-bold">
                        {fmt(row.sum)} {currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: COMMUNICATIONS & MANAGERS */}
      {tab === 'comms' && (
        <div className="space-y-5">
          <div className="ios-glass overflow-hidden rounded-[26px] p-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              Конверсія обдзвонів по категоріях / нішах ({commsMetrics.totalLeads} лідів)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                    <th className="py-2 pr-3">Категорія / Ніша</th>
                    <th className="py-2 px-2 text-right">Усього</th>
                    <th className="py-2 px-2 text-right">Опрацьовано</th>
                    <th className="py-2 px-2 text-right">Цікавить / КП</th>
                    <th className="py-2 px-2 text-right">Клієнти</th>
                    <th className="py-2 pl-2 text-right">Конверсія %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                  {commsMetrics.categories.map(([cat, c]) => {
                    const conv =
                      c.processed > 0
                        ? Math.round(((c.interested + c.converted) / c.processed) * 100)
                        : 0;
                    return (
                      <tr key={cat}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                          {cat}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">{c.total}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{c.processed}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-emerald-600">
                          {c.interested}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-700">
                          {c.converted}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono font-black">
                          {conv}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ios-glass overflow-hidden rounded-[26px] p-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              Ефективність менеджерів (дзвінки)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 text-[10px] font-bold uppercase text-slate-400 dark:border-white/10">
                    <th className="py-2 pr-3">Менеджер</th>
                    <th className="py-2 px-2 text-right">Призначено</th>
                    <th className="py-2 px-2 text-right">Опрацьовано</th>
                    <th className="py-2 px-2 text-right">Цікавить / КП</th>
                    <th className="py-2 px-2 text-right">Клієнти</th>
                    <th className="py-2 pl-2 text-right">Конверсія %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                  {commsMetrics.managers.map((m) => (
                    <tr key={m.userId}>
                      <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                        {m.name}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">{m.assigned}</td>
                      <td className="py-2.5 px-2 text-right font-mono">{m.called}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-emerald-600">
                        {m.interested}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-700">
                        {m.converted}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-black">
                        {m.conv}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
