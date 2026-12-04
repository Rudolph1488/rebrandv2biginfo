export type PeriodPreset =
  | '7d'
  | '14d'
  | '30d'
  | 'this_month'
  | 'last_month'
  | '90d'
  | '365d'
  | 'all'
  | 'custom';

export type ReportTab = 'finance' | 'clients' | 'products' | 'pipeline' | 'comms';

export interface FinanceReport {
  tab: 'finance';
  ordersCount: number;
  revenue: number;
  cost: number | null;
  grossMargin: number | null;
  marginPct: number | null;
  avgCheck: number;
  receivables: number;
  cashIn: number;
  cashOut: number;
  netProfit: number | null;
  cancelledCount: number;
  cancelledSum: number;
  sources: Array<{
    source: string;
    count: number;
    revenue: number;
    margin: number | null;
  }>;
  expenses: Array<{ category: string; amount: number }>;
  dailySeries: Array<{
    date: string;
    label: string;
    revenue: number;
    margin: number;
    count: number;
  }>;
}

export interface ClientsReport {
  tab: 'clients';
  totalClients: number;
  newClientsCount: number;
  repeatClientsCount: number;
  segments: Array<{
    segment: string;
    clientsTotal: number;
    repeatClients: number;
    ordersCount: number;
    revenue: number;
    avgCheck: number;
    margin: number | null;
    debt: number;
  }>;
  topClients: Array<{
    id: string;
    name: string;
    segment: string | null;
    ordersCount: number;
    revenue: number;
    margin: number | null;
    debt: number;
  }>;
}

export interface ProductsReport {
  tab: 'products';
  totalItemRev: number;
  brandings: Array<{
    method: string;
    qty: number;
    revenue: number;
    margin: number | null;
  }>;
  topProducts: Array<{
    name: string;
    category: string;
    qty: number;
    ordersCount: number;
    revenue: number;
    sharePct: number;
    cost: number | null;
    margin: number | null;
  }>;
}

export interface PipelineReport {
  tab: 'pipeline';
  byStatus: Array<{
    id: string;
    name: string;
    color: string;
    count: number;
    sum: number;
  }>;
  prodPending: number;
  prodInProgress: number;
  prodDone: number;
  overdue: number;
  avgProdHours: number | null;
}

export interface CommsReport {
  tab: 'comms';
  totalLeads: number;
  categories: Array<{
    category: string;
    total: number;
    processed: number;
    interested: number;
    converted: number;
  }>;
  managers: Array<{
    userId: string;
    name: string;
    assigned: number;
    called: number;
    interested: number;
    converted: number;
    conv: number;
  }>;
}

export type AnyReport =
  | FinanceReport
  | ClientsReport
  | ProductsReport
  | PipelineReport
  | CommsReport;

export function fmtMoney(val: number): string {
  return Number(val || 0).toLocaleString('uk-UA', {
    maximumFractionDigits: 0,
  });
}
