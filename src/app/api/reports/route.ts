import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

type ReportTab = 'finance' | 'clients' | 'products' | 'pipeline' | 'comms';

interface StatusRow {
  id: string;
  name: string;
  slug: string;
  color: string;
  position: number;
  is_final: boolean;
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

async function fetchAllPaged<T>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const pageSize = 1000;
  const all: T[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await buildQuery(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data || [];
    all.push(...rows);
    if (rows.length < pageSize) break;
    offset += pageSize;
    if (offset >= 50000) break;
  }
  return all;
}

export async function GET(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const orgId = searchParams.get('orgId') || '';
  const tab = (searchParams.get('tab') || 'finance') as ReportTab;
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const excludeCancelled = searchParams.get('excludeCancelled') !== 'false';
  const segment = searchParams.get('segment') || 'all';

  if (!orgId) {
    return NextResponse.json({ error: 'Missing orgId' }, { status: 400 });
  }

  const membership = ctx.memberships.find((m) => m.org_id === orgId);
  const isAdmin =
    Boolean(ctx.profile?.is_super_admin) ||
    membership?.role === 'owner' ||
    membership?.role === 'admin';
  const hasAccess =
    isAdmin ||
    Boolean(membership?.permissions?.cashflow) ||
    Boolean(membership?.permissions?.orders);

  if (!hasAccess) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const canViewCost =
    isAdmin || Boolean(membership?.permissions?.view_cost_price);

  const startIso = from ? new Date(`${from}T00:00:00`).toISOString() : null;
  const endIso = to ? new Date(`${to}T23:59:59.999`).toISOString() : null;

  const admin = createAdminClient();

  try {
    // Helper: load statuses + segment client filter when needed
    const loadStatusesAndClients = async () => {
      const [statusesRes, clients] = await Promise.all([
        admin
          .from('order_statuses')
          .select('id, name, slug, color, position, is_final')
          .eq('org_id', orgId)
          .order('position', { ascending: true }),
        fetchAllPaged<{
          id: string;
          contact_person: string;
          company_name: string | null;
          segment: string | null;
        }>((f, t) =>
          admin
            .from('clients')
            .select('id, contact_person, company_name, segment')
            .eq('org_id', orgId)
            .range(f, t)
        ),
      ]);
      const statuses = (statusesRes.data || []) as StatusRow[];
      const statusMap = new Map(statuses.map((s) => [s.id, s]));
      const clientMap = new Map(clients.map((c) => [c.id, c]));
      return { statuses, statusMap, clients, clientMap };
    };

    const loadPeriodOrders = async () =>
      fetchAllPaged<{
        id: string;
        status_id: string | null;
        client_id: string | null;
        source_name: string;
        total_amount: number;
        total_cost: number | null;
        production_status: string | null;
        production_accepted_at: string | null;
        production_completed_at: string | null;
        production_elapsed_seconds: number | null;
        deadline: string | null;
        created_at: string;
      }>((f, t) => {
        let q = admin
          .from('orders')
          .select(
            'id, status_id, client_id, source_name, total_amount, total_cost, production_status, production_accepted_at, production_completed_at, production_elapsed_seconds, deadline, created_at'
          )
          .eq('org_id', orgId);
        if (startIso) q = q.gte('created_at', startIso);
        if (endIso) q = q.lte('created_at', endIso);
        return q.order('created_at', { ascending: false }).range(f, t);
      });

    const filterBySegment = <T extends { client_id: string | null }>(
      rows: T[],
      clientMap: Map<string, { segment: string | null }>
    ) => {
      if (segment === 'all') return rows;
      return rows.filter((o) => {
        const seg = o.client_id ? clientMap.get(o.client_id)?.segment?.trim() : null;
        if (segment === '__empty__') return !seg;
        return seg === segment;
      });
    };

    // TAB 1: FINANCE & P&L
    if (tab === 'finance') {
      const [{ statusMap, clientMap }, rawOrders, periodTx, orderIncomeTx] =
        await Promise.all([
          loadStatusesAndClients(),
          loadPeriodOrders(),
          fetchAllPaged<{
            id: string;
            type: 'income' | 'expense';
            amount: number;
            category: string | null;
            order_id: string | null;
            occurred_at: string | null;
            created_at: string;
          }>((f, t) => {
            let q = admin
              .from('cashflow_transactions')
              .select('id, type, amount, category, order_id, occurred_at, created_at')
              .eq('org_id', orgId);
            if (startIso) q = q.gte('created_at', startIso);
            if (endIso) q = q.lte('created_at', endIso);
            return q.range(f, t);
          }),
          fetchAllPaged<{ order_id: string | null; amount: number }>((f, t) =>
            admin
              .from('cashflow_transactions')
              .select('order_id, amount')
              .eq('org_id', orgId)
              .eq('type', 'income')
              .not('order_id', 'is', null)
              .range(f, t)
          ),
        ]);

      const segOrders = filterBySegment(rawOrders, clientMap);
      const cancelled = segOrders.filter((o) =>
        isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
      );
      const activeOrders = excludeCancelled
        ? segOrders.filter(
            (o) => !isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
          )
        : segOrders;

      const paidByOrder = new Map<string, number>();
      for (const tx of orderIncomeTx) {
        if (!tx.order_id) continue;
        paidByOrder.set(
          tx.order_id,
          (paidByOrder.get(tx.order_id) || 0) + Number(tx.amount || 0)
        );
      }

      const revenue = activeOrders.reduce(
        (s, o) => s + Number(o.total_amount || 0),
        0
      );
      const cost = canViewCost
        ? activeOrders.reduce((s, o) => s + Number(o.total_cost || 0), 0)
        : 0;
      const grossMargin = revenue - cost;
      const marginPct = revenue > 0 ? Math.round((grossMargin / revenue) * 100) : 0;
      const avgCheck = activeOrders.length > 0 ? revenue / activeOrders.length : 0;

      let receivables = 0;
      for (const o of activeOrders) {
        const amt = Number(o.total_amount || 0);
        const paid = paidByOrder.get(o.id) || 0;
        if (amt > paid) receivables += amt - paid;
      }

      const cashIn = periodTx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + Number(t.amount || 0), 0);
      const cashOut = periodTx
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + Number(t.amount || 0), 0);
      const netProfit = grossMargin - cashOut;

      const cancelledSum = cancelled.reduce(
        (s, o) => s + Number(o.total_amount || 0),
        0
      );

      const bySource = new Map<
        string,
        { count: number; revenue: number; cost: number }
      >();
      const dailyMap = new Map<
        string,
        { revenue: number; cost: number; margin: number; count: number }
      >();

      for (const o of activeOrders) {
        const amt = Number(o.total_amount || 0);
        const c = canViewCost ? Number(o.total_cost || 0) : 0;

        const src = o.source_name?.trim() || 'CRM';
        const sCur = bySource.get(src) || { count: 0, revenue: 0, cost: 0 };
        sCur.count += 1;
        sCur.revenue += amt;
        sCur.cost += c;
        bySource.set(src, sCur);

        const key = new Date(o.created_at).toISOString().slice(0, 10);
        const dCur = dailyMap.get(key) || {
          revenue: 0,
          cost: 0,
          margin: 0,
          count: 0,
        };
        dCur.revenue += amt;
        dCur.cost += c;
        dCur.margin += amt - c;
        dCur.count += 1;
        dailyMap.set(key, dCur);
      }

      const expenseByCat = new Map<string, number>();
      for (const t of periodTx) {
        if (t.type !== 'expense') continue;
        const cat = t.category?.trim() || 'Інші витрати';
        expenseByCat.set(cat, (expenseByCat.get(cat) || 0) + Number(t.amount || 0));
      }

      return NextResponse.json({
        tab: 'finance',
        ordersCount: activeOrders.length,
        revenue,
        cost: canViewCost ? cost : null,
        grossMargin: canViewCost ? grossMargin : null,
        marginPct: canViewCost ? marginPct : null,
        avgCheck,
        receivables,
        cashIn,
        cashOut,
        netProfit: canViewCost ? netProfit : null,
        cancelledCount: cancelled.length,
        cancelledSum,
        sources: Array.from(bySource.entries())
          .sort((a, b) => b[1].revenue - a[1].revenue)
          .map(([source, s]) => ({
            source,
            count: s.count,
            revenue: s.revenue,
            margin: canViewCost ? s.revenue - s.cost : null,
          })),
        expenses: Array.from(expenseByCat.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([category, amount]) => ({ category, amount })),
        dailySeries: Array.from(dailyMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(-45)
          .map(([date, val]) => ({
            date,
            label: new Date(`${date}T00:00:00`).toLocaleDateString('uk-UA', {
              day: '2-digit',
              month: '2-digit',
            }),
            revenue: val.revenue,
            margin: canViewCost ? val.margin : 0,
            count: val.count,
          })),
      });
    }

    // TAB 2: CLIENTS & AUDIENCE SEGMENTS
    if (tab === 'clients') {
      const [{ statusMap, clients, clientMap }, rawOrders, allOrdersClientIds, orderIncomeTx] =
        await Promise.all([
          loadStatusesAndClients(),
          loadPeriodOrders(),
          fetchAllPaged<{ client_id: string | null; status_id: string | null }>(
            (f, t) =>
              admin
                .from('orders')
                .select('client_id, status_id')
                .eq('org_id', orgId)
                .not('client_id', 'is', null)
                .range(f, t)
          ),
          fetchAllPaged<{ order_id: string | null; amount: number }>((f, t) =>
            admin
              .from('cashflow_transactions')
              .select('order_id, amount')
              .eq('org_id', orgId)
              .eq('type', 'income')
              .not('order_id', 'is', null)
              .range(f, t)
          ),
        ]);

      const segOrders = filterBySegment(rawOrders, clientMap);
      const activeOrders = excludeCancelled
        ? segOrders.filter(
            (o) => !isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
          )
        : segOrders;

      const paidByOrder = new Map<string, number>();
      for (const tx of orderIncomeTx) {
        if (!tx.order_id) continue;
        paidByOrder.set(
          tx.order_id,
          (paidByOrder.get(tx.order_id) || 0) + Number(tx.amount || 0)
        );
      }

      const ordersByClientAllTime = new Map<string, number>();
      for (const o of allOrdersClientIds) {
        if (!o.client_id) continue;
        if (
          excludeCancelled &&
          isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
        ) {
          continue;
        }
        ordersByClientAllTime.set(
          o.client_id,
          (ordersByClientAllTime.get(o.client_id) || 0) + 1
        );
      }

      const byClient = new Map<
        string,
        {
          id: string;
          name: string;
          segment: string | null;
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
          id: c.id,
          name: c.company_name || c.contact_person,
          segment: c.segment,
          ordersCount: 0,
          revenue: 0,
          cost: 0,
          debt: 0,
        };
        const amt = Number(o.total_amount || 0);
        const paid = paidByOrder.get(o.id) || 0;
        cur.ordersCount += 1;
        cur.revenue += amt;
        cur.cost += canViewCost ? Number(o.total_cost || 0) : 0;
        if (amt > paid) cur.debt += amt - paid;
        byClient.set(c.id, cur);
      }

      const segMap = new Map<
        string,
        {
          segment: string;
          clientsTotal: number;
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
          segment: seg,
          clientsTotal: 0,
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
        const seg = entry.segment?.trim() || 'Без групи';
        const cur = segMap.get(seg);
        if (!cur) continue;
        cur.ordersCount += entry.ordersCount;
        cur.revenue += entry.revenue;
        cur.cost += entry.cost;
        cur.debt += entry.debt;
      }

      let newClientsCount = 0;
      let repeatClientsCount = 0;
      for (const entry of byClient.values()) {
        if ((ordersByClientAllTime.get(entry.id) || 0) >= 2) {
          repeatClientsCount += 1;
        } else {
          newClientsCount += 1;
        }
      }

      return NextResponse.json({
        tab: 'clients',
        totalClients: clients.length,
        newClientsCount,
        repeatClientsCount,
        segments: Array.from(segMap.values())
          .sort((a, b) => b.revenue - a.revenue)
          .map((s) => ({
            segment: s.segment,
            clientsTotal: s.clientsTotal,
            repeatClients: s.repeatClients,
            ordersCount: s.ordersCount,
            revenue: s.revenue,
            avgCheck: s.ordersCount > 0 ? s.revenue / s.ordersCount : 0,
            margin: canViewCost ? s.revenue - s.cost : null,
            debt: s.debt,
          })),
        topClients: Array.from(byClient.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 30)
          .map((c) => ({
            id: c.id,
            name: c.name,
            segment: c.segment,
            ordersCount: c.ordersCount,
            revenue: c.revenue,
            margin: canViewCost ? c.revenue - c.cost : null,
            debt: c.debt,
          })),
      });
    }

    // TAB 3: PRODUCTS & BRANDING
    if (tab === 'products') {
      const [{ statusMap, clientMap }, rawOrders, products] = await Promise.all([
        loadStatusesAndClients(),
        loadPeriodOrders(),
        fetchAllPaged<{ id: string; name: string; category: string | null }>(
          (f, t) =>
            admin
              .from('products')
              .select('id, name, category')
              .eq('org_id', orgId)
              .range(f, t)
        ),
      ]);

      const segOrders = filterBySegment(rawOrders, clientMap);
      const activeOrders = excludeCancelled
        ? segOrders.filter(
            (o) => !isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
          )
        : segOrders;
      const orderIds = activeOrders.map((o) => o.id);
      const productMap = new Map(products.map((p) => [p.id, p]));

      const items: Array<{
        order_id: string;
        product_id: string | null;
        name: string;
        qty: number;
        unit_price: number;
        unit_cost: number | null;
        branding_method: string | null;
      }> = [];

      // Chunk order_id IN queries in batches of 250
      for (let i = 0; i < orderIds.length; i += 250) {
        const chunk = orderIds.slice(i, i + 250);
        const { data, error } = await admin
          .from('order_items')
          .select('order_id, product_id, name, qty, unit_price, unit_cost, branding_method')
          .in('order_id', chunk);
        if (error) throw new Error(error.message);
        if (data) items.push(...data);
      }

      const totalItemRev = items.reduce(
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
        { qty: number; revenue: number; cost: number }
      >();

      for (const it of items) {
        const prod = it.product_id ? productMap.get(it.product_id) : undefined;
        const key = it.product_id || it.name.trim().toLowerCase();
        const q = Number(it.qty || 1);
        const rev = Number(it.unit_price || 0) * q;
        const cost = canViewCost ? Number(it.unit_cost || 0) * q : 0;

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
        const bCur = byBranding.get(method) || { qty: 0, revenue: 0, cost: 0 };
        bCur.qty += q;
        bCur.revenue += rev;
        bCur.cost += cost;
        byBranding.set(method, bCur);
      }

      return NextResponse.json({
        tab: 'products',
        totalItemRev,
        brandings: Array.from(byBranding.entries())
          .sort((a, b) => b[1].revenue - a[1].revenue)
          .map(([method, b]) => ({
            method,
            qty: b.qty,
            revenue: b.revenue,
            margin: canViewCost ? b.revenue - b.cost : null,
          })),
        topProducts: Array.from(byProduct.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 40)
          .map((p) => ({
            name: p.name,
            category: p.category,
            qty: p.qty,
            ordersCount: p.ordersSet.size,
            revenue: p.revenue,
            sharePct:
              totalItemRev > 0
                ? Number(((p.revenue / totalItemRev) * 100).toFixed(1))
                : 0,
            cost: canViewCost ? p.cost : null,
            margin: canViewCost ? p.revenue - p.cost : null,
          })),
      });
    }

    // TAB 4: PIPELINE & PRODUCTION
    if (tab === 'pipeline') {
      const [{ statuses, statusMap, clientMap }, rawOrders] = await Promise.all([
        loadStatusesAndClients(),
        loadPeriodOrders(),
      ]);

      const segOrders = filterBySegment(rawOrders, clientMap);
      const activeOrders = excludeCancelled
        ? segOrders.filter(
            (o) => !isCancelledStatus(o.status_id ? statusMap.get(o.status_id) : undefined)
          )
        : segOrders;

      const byStatus = statuses.map((st) => {
        const list = segOrders.filter((o) => o.status_id === st.id);
        const sum = list.reduce((s, o) => s + Number(o.total_amount || 0), 0);
        return {
          id: st.id,
          name: st.name,
          color: st.color,
          count: list.length,
          sum,
        };
      });

      const prodPending = activeOrders.filter(
        (o) => o.production_status === 'pending'
      ).length;
      const prodInProgress = activeOrders.filter(
        (o) => o.production_status === 'in_progress'
      ).length;
      const prodDone = activeOrders.filter(
        (o) => o.production_status === 'done'
      ).length;

      const nowMs = Date.now();
      const overdue = activeOrders.filter((o) => {
        if (!o.deadline) return false;
        const st = o.status_id ? statusMap.get(o.status_id) : undefined;
        if (st?.is_final) return false;
        return new Date(`${o.deadline}T23:59:59`).getTime() < nowMs;
      }).length;

      let durationSumHrs = 0;
      let durationCount = 0;
      for (const o of activeOrders) {
        if (o.production_elapsed_seconds && o.production_elapsed_seconds > 0) {
          durationSumHrs += o.production_elapsed_seconds / 3600;
          durationCount += 1;
        } else if (o.production_accepted_at && o.production_completed_at) {
          const diff =
            new Date(o.production_completed_at).getTime() -
            new Date(o.production_accepted_at).getTime();
          if (diff > 0) {
            durationSumHrs += diff / 3600000;
            durationCount += 1;
          }
        }
      }

      return NextResponse.json({
        tab: 'pipeline',
        byStatus,
        prodPending,
        prodInProgress,
        prodDone,
        overdue,
        avgProdHours: durationCount > 0 ? durationSumHrs / durationCount : null,
      });
    }

    // TAB 5: COMMUNICATIONS & MANAGERS
    const [campaignsRes, membersRes, leads] = await Promise.all([
      admin.from('call_campaigns').select('id, category').eq('org_id', orgId),
      admin
        .from('organization_members')
        .select('user_id, role, profile:profiles(id, full_name, email)')
        .eq('org_id', orgId),
      fetchAllPaged<{
        campaign_id: string;
        category: string | null;
        status: string;
        assigned_to: string | null;
        last_called_by: string | null;
      }>((f, t) => {
        let q = admin
          .from('call_leads')
          .select('campaign_id, category, status, assigned_to, last_called_by')
          .eq('org_id', orgId);
        if (startIso) q = q.gte('created_at', startIso);
        if (endIso) q = q.lte('created_at', endIso);
        return q.range(f, t);
      }),
    ]);

    const campaignMap = new Map(
      (campaignsRes.data || []).map((c) => [c.id as string, c.category as string | null])
    );

    const byCategory = new Map<
      string,
      { total: number; processed: number; interested: number; converted: number }
    >();
    for (const l of leads) {
      const cat =
        l.category?.trim() ||
        campaignMap.get(l.campaign_id)?.trim() ||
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

    const managers = (membersRes.data || [])
      .map((m) => {
        const p = Array.isArray(m.profile) ? m.profile[0] : m.profile;
        const userId = m.user_id as string;
        const assigned = leads.filter((l) => l.assigned_to === userId).length;
        const called = leads.filter((l) => l.last_called_by === userId);
        const interested = called.filter((l) => l.status === 'interested').length;
        const converted = called.filter((l) => l.status === 'converted').length;
        const conv =
          called.length > 0
            ? Math.round(((interested + converted) / called.length) * 100)
            : 0;
        return {
          userId,
          name: (p?.full_name || p?.email || 'Співробітник') as string,
          assigned,
          called: called.length,
          interested,
          converted,
          conv,
        };
      })
      .sort((a, b) => b.called - a.called);

    return NextResponse.json({
      tab: 'comms',
      totalLeads: leads.length,
      categories: Array.from(byCategory.entries())
        .sort((a, b) => b[1].total - a[1].total)
        .map(([category, c]) => ({ category, ...c })),
      managers,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Report query failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
