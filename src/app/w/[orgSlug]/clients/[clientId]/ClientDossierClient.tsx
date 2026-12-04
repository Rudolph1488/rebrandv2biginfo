'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import NovaPoshtaPicker from '@/components/NovaPoshtaPicker';
import type {
  ClientRecord,
  OrderRecord,
  OrderStatus,
  Organization,
} from '@/types/crm';
import {
  ArrowLeft,
  Phone,
  PhoneCall,
  Mail,
  Building2,
  MapPin,
  MessageCircle,
  ShoppingCart,
  TrendingUp,
  Receipt,
  Save,
  Loader2,
  Trash2,
  Truck,
  User,
  Edit3,
  Clock,
  CalendarClock,
  Send,
  Plus,
} from 'lucide-react';

interface InteractionRow {
  id: string;
  channel: string;
  direction: string;
  outcome: string | null;
  summary: string;
  next_follow_up_at: string | null;
  created_at: string;
}

interface LinkedLeadRow {
  id: string;
  status: string;
  notes: string | null;
  last_called_at: string | null;
  attempts_count: number;
  created_at: string;
}

const CHANNEL_META: Record<string, { label: string; badgeCls: string }> = {
  call: {
    label: 'Дзвінок',
    badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  telegram: {
    label: 'Telegram',
    badgeCls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  viber: {
    label: 'Viber',
    badgeCls: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  email: {
    label: 'Email',
    badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  meeting: {
    label: 'Зустріч',
    badgeCls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  },
  note: {
    label: 'Нотатка',
    badgeCls: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
  },
};

export default function ClientDossierClient({
  org,
  currentUserId,
  initialClient,
  orders,
  statuses,
  canViewCost,
  canDelete,
  campaigns = [],
  initialInteractions = [],
  linkedLeads = [],
  paidTotal = 0,
}: {
  org: Organization;
  currentUserId: string;
  initialClient: ClientRecord;
  orders: OrderRecord[];
  statuses: OrderStatus[];
  canViewCost: boolean;
  canDelete: boolean;
  campaigns?: Array<{ id: string; name: string }>;
  initialInteractions?: InteractionRow[];
  linkedLeads?: LinkedLeadRow[];
  paidTotal?: number;
}) {
  const router = useRouter();
  const [client, setClient] = useState<ClientRecord>(initialClient);
  const [tab, setTab] = useState<'overview' | 'timeline' | 'orders' | 'edit'>('overview');
  const [interactions, setInteractions] = useState<InteractionRow[]>(initialInteractions);
  const [logChannel, setLogChannel] = useState<'call' | 'telegram' | 'viber' | 'email' | 'meeting' | 'note'>('call');
  const [logOutcome, setLogOutcome] = useState('Домовились');
  const [logSummary, setLogSummary] = useState('');
  const [logFollowUp, setLogFollowUp] = useState('');
  const [savingLog, setSavingLog] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  // Quick notes state
  const [quickNotes, setQuickNotes] = useState(initialClient.notes || '');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [pushCampaignId, setPushCampaignId] = useState(campaigns[0]?.id || '');
  const [pushing, setPushing] = useState(false);
  const [pushBanner, setPushBanner] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Full edit state
  const [clientType, setClientType] = useState<'b2c' | 'b2b'>(
    initialClient.client_type === 'b2b' ? 'b2b' : 'b2c'
  );
  const [contactPerson, setContactPerson] = useState(initialClient.contact_person);
  const [companyName, setCompanyName] = useState(initialClient.company_name || '');
  const [edrpou, setEdrpou] = useState(initialClient.edrpou || '');
  const [legalAddress, setLegalAddress] = useState(initialClient.legal_address || '');
  const [iban, setIban] = useState(initialClient.iban || '');
  const [phone, setPhone] = useState(initialClient.phone || '');
  const [email, setEmail] = useState(initialClient.email || '');
  const [tgUsername, setTgUsername] = useState(initialClient.telegram_username || '');
  const [npCity, setNpCity] = useState(initialClient.np_city_name || '');
  const [npWarehouse, setNpWarehouse] = useState(initialClient.np_warehouse_name || '');
  const [segment, setSegment] = useState(initialClient.segment || '');
  const [notes, setNotes] = useState(initialClient.notes || '');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const currencySymbol =
    org.currency === 'USD' ? '$' : org.currency === 'EUR' ? '€' : '₴';

  const totalRevenue = orders.reduce(
    (s, o) => s + Number(o.total_amount || 0),
    0
  );
  const avgCheck = orders.length > 0 ? totalRevenue / orders.length : 0;
  const debtAmount = Math.max(0, totalRevenue - paidTotal);

  const lastCommAt =
    client.last_contacted_at ||
    interactions[0]?.created_at ||
    linkedLeads.find((l) => l.last_called_at)?.last_called_at ||
    null;

  async function handleLogInteraction(e: React.FormEvent) {
    e.preventDefault();
    if (!logSummary.trim()) return;
    setSavingLog(true);
    setLogError(null);
    const nowIso = new Date().toISOString();
    const followUpIso = logFollowUp
      ? new Date(logFollowUp).toISOString()
      : null;

    const supabase = createClient();
    const { data, error } = await supabase
      .from('client_interactions')
      .insert({
        org_id: org.id,
        client_id: client.id,
        user_id: currentUserId,
        channel: logChannel,
        direction: 'outbound',
        outcome: logOutcome.trim() || null,
        summary: logSummary.trim(),
        next_follow_up_at: followUpIso,
      })
      .select('id, channel, direction, outcome, summary, next_follow_up_at, created_at')
      .single();

    if (error) {
      setLogError(error.message);
      setSavingLog(false);
      return;
    }

    await supabase
      .from('clients')
      .update({
        last_contacted_at: nowIso,
        ...(followUpIso ? { next_follow_up_at: followUpIso } : {}),
        updated_at: nowIso,
      })
      .eq('id', client.id);

    if (data) {
      setInteractions((prev) => [data as InteractionRow, ...prev]);
      setClient((prev) => ({
        ...prev,
        last_contacted_at: nowIso,
        next_follow_up_at: followUpIso || prev.next_follow_up_at,
      }));
      setLogSummary('');
      setLogFollowUp('');
    }
    setSavingLog(false);
  }

  const initials = client.contact_person
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  async function handleSaveQuickNotes() {
    setSavingNotes(true);
    setNotesSaved(false);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('clients')
      .update({
        notes: quickNotes.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', client.id)
      .select()
      .single();

    if (!error && data) {
      setClient(data as ClientRecord);
      setNotes(quickNotes);
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2000);
    }
    setSavingNotes(false);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSavingEdit(true);
    setEditError(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('clients')
      .update({
        client_type: clientType,
        contact_person: contactPerson.trim() || companyName.trim(),
        company_name: companyName.trim() || null,
        edrpou: clientType === 'b2b' ? edrpou.trim() || null : null,
        legal_address: clientType === 'b2b' ? legalAddress.trim() || null : null,
        iban: clientType === 'b2b' ? iban.trim() || null : null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        telegram_username: tgUsername.trim() || null,
        np_city_name: npCity.trim() || null,
        np_warehouse_name: npWarehouse.trim() || null,
        segment: segment.trim() || null,
        notes: notes.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', client.id)
      .select()
      .single();

    if (error) {
      setEditError(error.message);
    } else if (data) {
      setClient(data as ClientRecord);
      setQuickNotes(notes);
      setTab('overview');
      router.refresh();
    }
    setSavingEdit(false);
  }

  async function handleDeleteClient() {
    if (!canDelete) return;
    setDeleting(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('clients')
      .delete()
      .eq('id', client.id);
    setDeleting(false);
    if (!error) {
      setDeleteModalOpen(false);
      router.push(`/w/${org.slug}/clients`);
      router.refresh();
    }
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-white/40';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Back Link */}
      <Link
        href={`/w/${org.slug}/clients`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Назад до списку клієнтів
      </Link>

      {/* Dossier Header Card */}
      <div className="ios-glass relative overflow-hidden rounded-[28px] p-6">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full opacity-15 blur-3xl"
          style={{ backgroundColor: org.primary_color }}
        />

        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-white shadow-sm"
              style={{ backgroundColor: org.primary_color }}
            >
              {initials || <User className="h-6 w-6" />}
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                {client.contact_person}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                {client.company_name && (
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                    <Building2 className="h-3.5 w-3.5" /> {client.company_name}
                  </span>
                )}
                {client.client_type === 'b2b' && (
                  <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    B2B{client.edrpou ? ` • ЄДРПОУ ${client.edrpou}` : ''}
                  </span>
                )}
                {client.segment && (
                  <span className="inline-flex items-center rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                    {client.segment}
                  </span>
                )}
                <span>
                  У базі з{' '}
                  {new Date(client.created_at).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' })}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/w/${org.slug}/orders?new=1&clientId=${client.id}`}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 sm:flex-none"
              style={{ backgroundColor: org.primary_color }}
            >
              <ShoppingCart className="h-3.5 w-3.5" /> Нове замовлення
            </Link>
            <button
              type="button"
              onClick={() => setTab('edit')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Edit3 className="h-3.5 w-3.5" /> Редагувати
            </button>
            {canDelete && campaigns.length > 0 && (
              <button
                type="button"
                onClick={() => setPushModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-white/10 dark:bg-white/5 dark:text-indigo-300 dark:hover:bg-white/10"
              >
                <PhoneCall className="h-3.5 w-3.5" /> В обдзвін
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="rounded-xl border border-slate-200 p-2.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-white/10 dark:hover:bg-red-500/10"
                title="Видалити клієнта"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 5 Pro CRM KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="ios-glass rounded-[24px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Оборот (LTV)
            </span>
            <TrendingUp className="hidden h-4 w-4 text-emerald-500 sm:block" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white sm:text-xl">
            {totalRevenue.toLocaleString('uk-UA', { maximumFractionDigits: 0 })}{' '}
            {currencySymbol}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {orders.length} замовл. • сер. {avgCheck.toLocaleString('uk-UA', { maximumFractionDigits: 0 })} {currencySymbol}
          </p>
        </div>

        <div className="ios-glass rounded-[24px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Сплачено / Борг
            </span>
            <Receipt className="hidden h-4 w-4 text-slate-400 sm:block" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-xl">
            {paidTotal.toLocaleString('uk-UA', { maximumFractionDigits: 0 })}{' '}
            {currencySymbol}
          </p>
          <p
            className={`mt-0.5 text-[11px] font-semibold ${
              debtAmount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
            }`}
          >
            {debtAmount > 0
              ? `Борг: ${debtAmount.toLocaleString('uk-UA', { maximumFractionDigits: 0 })} ${currencySymbol}`
              : 'Боргів немає'}
          </p>
        </div>

        <div className="ios-glass rounded-[24px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Замовлень
            </span>
            <ShoppingCart className="hidden h-4 w-4 text-slate-400 sm:block" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white sm:text-xl">
            {orders.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {orders[0]
              ? `Ост.: ${new Date(orders[0].created_at).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' })}`
              : 'Ще не було'}
          </p>
        </div>

        <div className="ios-glass rounded-[24px] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Остання комунікація
            </span>
            <Clock className="hidden h-4 w-4 text-indigo-500 sm:block" />
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white sm:text-base">
            {lastCommAt
              ? new Date(lastCommAt).toLocaleString('uk-UA', {
                  day: '2-digit',
                  month: '2-digit',
                  year: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'Europe/Kyiv',
                })
              : 'Ще не було'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {interactions[0]
              ? CHANNEL_META[interactions[0].channel]?.label || interactions[0].channel
              : `${interactions.length + linkedLeads.length} дотиків`}
          </p>
        </div>

        <div className="ios-glass col-span-2 rounded-[24px] p-4 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Наступний контакт
            </span>
            <CalendarClock className="hidden h-4 w-4 text-amber-500 sm:block" />
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white sm:text-base">
            {client.next_follow_up_at
              ? new Date(client.next_follow_up_at).toLocaleString('uk-UA', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'Europe/Kyiv',
                })
              : 'Не заплановано'}
          </p>
          <button
            type="button"
            onClick={() => setTab('timeline')}
            className="mt-0.5 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            + Записати контакт
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-white/10">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`shrink-0 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
            tab === 'overview'
              ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          Профіль і Доставка
        </button>
        <button
          type="button"
          onClick={() => setTab('timeline')}
          className={`shrink-0 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
            tab === 'timeline'
              ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          Комунікації ({interactions.length + linkedLeads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`shrink-0 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
            tab === 'orders'
              ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          Історія замовлень ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('edit')}
          className={`shrink-0 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
            tab === 'edit'
              ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          Редагувати дані
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Contacts & Delivery */}
          <div className="ios-glass space-y-4 rounded-[26px] p-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Контакти та Нова Пошта
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-white/10">
                <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Phone className="h-3.5 w-3.5" /> Телефон
                </span>
                {client.phone ? (
                  <a
                    href={`tel:${client.phone}`}
                    className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {client.phone}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-white/10">
                <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Mail className="h-3.5 w-3.5" /> Email
                </span>
                {client.email ? (
                  <a
                    href={`mailto:${client.email}`}
                    className="font-medium text-slate-800 hover:underline dark:text-slate-200"
                  >
                    {client.email}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-white/10">
                <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <MessageCircle className="h-3.5 w-3.5" /> Telegram
                </span>
                {client.telegram_username ? (
                  <a
                    href={`https://t.me/${client.telegram_username.replace('@', '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    @{client.telegram_username.replace('@', '')}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>

              <div className="flex items-start justify-between gap-4 pt-0.5">
                <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5" /> Нова Пошта
                </span>
                <span className="text-right text-xs font-medium text-slate-800 dark:text-slate-200">
                  {client.np_city_name || client.np_warehouse_name
                    ? `${client.np_city_name || ''}${
                        client.np_warehouse_name
                          ? `, ${client.np_warehouse_name}`
                          : ''
                      }`
                    : 'Не вказано'}
                </span>
              </div>
            </div>

            {client.phone && (
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                <a
                  href={`tel:${client.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Phone className="h-3 w-3" /> Подзвонити
                </a>
                <a
                  href={`viber://chat?number=${encodeURIComponent(client.phone.replace(/[^\d+]/g, ''))}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  <MessageCircle className="h-3 w-3" /> Viber
                </a>
                {client.telegram_username && (
                  <a
                    href={`https://t.me/${client.telegram_username.replace('@', '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600"
                  >
                    <Send className="h-3 w-3" /> Telegram
                  </a>
                )}
              </div>
            )}

            {(client.client_type === 'b2b' ||
              client.edrpou ||
              client.iban ||
              client.legal_address) && (
              <div className="space-y-1.5 rounded-2xl border border-amber-200/70 bg-amber-50/50 p-3.5 text-xs dark:border-amber-500/20 dark:bg-amber-500/5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  B2B Реквізити
                </p>
                {client.edrpou && (
                  <p>
                    <span className="text-slate-500">ЄДРПОУ / ІПН: </span>
                    <span className="font-mono font-semibold">{client.edrpou}</span>
                  </p>
                )}
                {client.iban && (
                  <p className="break-all">
                    <span className="text-slate-500">IBAN: </span>
                    <span className="font-mono font-semibold">{client.iban}</span>
                  </p>
                )}
                {client.legal_address && (
                  <p>
                    <span className="text-slate-500">Юр. адреса: </span>
                    {client.legal_address}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Quick Notes */}
          <div className="ios-glass flex flex-col justify-between rounded-[26px] p-5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Нотатки менеджера
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                ЄДРПОУ, побажання клієнта, умови співпраці
              </p>
              <textarea
                rows={5}
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="Додайте нотатку по клієнту..."
                className={`${inputCls} mt-3`}
              />
            </div>

            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                disabled={savingNotes}
                onClick={handleSaveQuickNotes}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: org.primary_color }}
              >
                {savingNotes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Зберегти нотатку
              </button>
              {notesSaved && (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  ✓ Збережено
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMMUNICATIONS TIMELINE */}
      {tab === 'timeline' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <form
            onSubmit={handleLogInteraction}
            className="ios-glass space-y-3 rounded-[26px] p-5 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Plus className="h-4 w-4 text-indigo-500" />
              Зафіксувати комунікацію
            </h2>
            {logError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {logError}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {(
                ['call', 'telegram', 'viber', 'email', 'meeting', 'note'] as const
              ).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setLogChannel(ch)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                    logChannel === ch
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {CHANNEL_META[ch].label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['Домовились', 'Передзвонити', 'Надіслано КП', 'Недодзвон', 'Відмова'].map(
                (out) => (
                  <button
                    key={out}
                    type="button"
                    onClick={() => setLogOutcome(out)}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold transition ${
                      logOutcome === out
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white/70 text-slate-500 dark:bg-white/5 dark:text-slate-400'
                    }`}
                  >
                    {out}
                  </button>
                )
              )}
            </div>

            <textarea
              required
              rows={3}
              value={logSummary}
              onChange={(e) => setLogSummary(e.target.value)}
              placeholder="Про що домовились з клієнтом..."
              className={inputCls}
            />

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Наступний контакт / нагадування (необов’язково)
              </label>
              <input
                type="datetime-local"
                value={logFollowUp}
                onChange={(e) => setLogFollowUp(e.target.value)}
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={savingLog}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: org.primary_color }}
            >
              {savingLog && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Зберегти в історію
            </button>
          </form>

          <div className="ios-glass space-y-3 rounded-[26px] p-5 lg:col-span-7">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Стрічка подій та комунікацій
            </h2>
            {interactions.length === 0 && linkedLeads.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Історія комунікацій поки порожня. Зафіксуйте перший дзвінок або переписку зліва.
              </p>
            ) : (
              <div className="space-y-2.5">
                {interactions.map((it) => {
                  const meta = CHANNEL_META[it.channel] || CHANNEL_META.note;
                  return (
                    <div
                      key={it.id}
                      className="rounded-2xl border border-white/70 bg-white/60 p-3.5 text-xs dark:border-white/10 dark:bg-white/5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${meta.badgeCls}`}
                          >
                            {meta.label}
                          </span>
                          {it.outcome && (
                            <span className="rounded-lg bg-slate-900/5 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                              {it.outcome}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(it.created_at).toLocaleString('uk-UA', {
                            timeZone: 'Europe/Kyiv',
                          })}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                        {it.summary}
                      </p>
                      {it.next_follow_up_at && (
                        <p className="mt-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          Наступний контакт:{' '}
                          {new Date(it.next_follow_up_at).toLocaleString('uk-UA', {
                            timeZone: 'Europe/Kyiv',
                          })}
                        </p>
                      )}
                    </div>
                  );
                })}
                {linkedLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-2xl border border-indigo-200/70 bg-indigo-50/40 p-3.5 text-xs dark:border-indigo-500/20 dark:bg-indigo-500/5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                        Холодний обдзвін • {lead.attempts_count} спроб
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(
                          lead.last_called_at || lead.created_at
                        ).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })}
                      </span>
                    </div>
                    {lead.notes && (
                      <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                        {lead.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ORDER HISTORY */}
      {tab === 'orders' && (
        <div className="ios-glass overflow-hidden rounded-[26px]">
          {orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              У цього клієнта ще немає замовлень.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/10">
              {orders.map((ord) => {
                const st = statuses.find((s) => s.id === ord.status_id);
                return (
                  <Link
                    key={ord.id}
                    href={`/w/${org.slug}/orders/${ord.id}`}
                    className="flex flex-col justify-between gap-2 p-4 transition hover:bg-slate-50/70 dark:hover:bg-white/[0.02] sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-slate-400">
                        #{ord.order_number}
                      </span>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {new Date(ord.created_at).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' })} •{' '}
                          {ord.source_name}
                        </p>
                        {ord.ttn && (
                          <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-indigo-600 dark:text-indigo-400">
                            <Truck className="h-3 w-3" /> {ord.ttn}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      {st && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${st.color}20`,
                            color: st.color,
                          }}
                        >
                          {st.name}
                        </span>
                      )}
                      <div className="text-right">
                        <p className="font-bold tabular-nums text-slate-900 dark:text-white">
                          {Number(ord.total_amount).toFixed(2)} {currencySymbol}
                        </p>
                        {canViewCost && ord.total_cost !== undefined && (
                          <p className="text-[11px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                            Маржа:{' '}
                            {(
                              Number(ord.total_amount) - Number(ord.total_cost)
                            ).toFixed(0)}{' '}
                            {currencySymbol}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FULL EDIT */}
      {tab === 'edit' && (
        <form
          onSubmit={handleSaveEdit}
          className="ios-glass space-y-4 rounded-[26px] p-6"
        >
          {editError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
              Помилка збереження: {editError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Контактна особа *
              </label>
              <input
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Тип клієнта
              </label>
              <select
                value={clientType}
                onChange={(e) =>
                  setClientType(e.target.value === 'b2b' ? 'b2b' : 'b2c')
                }
                className={inputCls}
              >
                <option value="b2c">Фізособа (B2C)</option>
                <option value="b2b">Компанія / ФОП (B2B)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Компанія / Організація
              </label>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className={inputCls}
              />
            </div>
            {clientType === 'b2b' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    ЄДРПОУ / ІПН
                  </label>
                  <input
                    value={edrpou}
                    onChange={(e) => setEdrpou(e.target.value)}
                    placeholder="44043986"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    IBAN клієнта
                  </label>
                  <input
                    value={iban}
                    onChange={(e) => setIban(e.target.value)}
                    placeholder="UA..."
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Юридична адреса
                  </label>
                  <input
                    value={legalAddress}
                    onChange={(e) => setLegalAddress(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Група / Аудиторія (сегмент)
              </label>
              <input
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                placeholder="Напр. Бізнес, Ресторани, Салони краси"
                className={inputCls}
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {['Бізнес', 'Ресторани', 'Салони краси', 'Медицина', 'ІТ', 'Роздріб'].map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSegment(preset)}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold transition ${
                        segment === preset
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  )
                )}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Телефон
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Telegram @username
              </label>
              <input
                value={tgUsername}
                onChange={(e) => setTgUsername(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
              <NovaPoshtaPicker
                orgId={org.id}
                city={npCity}
                warehouse={npWarehouse}
                onCityChange={setNpCity}
                onWarehouseChange={setNpWarehouse}
                inputClassName={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Нотатки
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 dark:border-white/10 dark:text-slate-300"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: org.primary_color }}
            >
              {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
              Зберегти зміни
            </button>
          </div>
        </form>
      )}

      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => !deleting && setDeleteModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Видалити клієнта?
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Ви дійсно хочете видалити клієнта{' '}
              <strong className="text-slate-900 dark:text-white">
                «{client.contact_person}»
              </strong>
              ? Цю дію неможливо скасувати.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
              >
                Скасувати
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteClient}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Видалити
              </button>
            </div>
          </div>
        </div>
      )}

      {pushBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
          {pushBanner}
        </div>
      )}

      {pushModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#0d1017]">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Додати клієнта в кампанію обдзвону
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {client.company_name || client.contact_person} буде додано в чергу обдзвону.
            </p>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Кампанія
              </label>
              <select
                value={pushCampaignId}
                onChange={(e) => setPushCampaignId(e.target.value)}
                className={inputCls}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={pushing}
                onClick={() => setPushModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300"
              >
                Скасувати
              </button>
              <button
                type="button"
                disabled={pushing || !pushCampaignId}
                onClick={async () => {
                  setPushing(true);
                  try {
                    const res = await fetch('/api/communications/leads', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'import_from_clients',
                        orgId: org.id,
                        campaignId: pushCampaignId,
                        clientIds: [client.id],
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setPushBanner(data.error || 'Помилка додавання');
                    } else {
                      setPushBanner(
                        data.insertedCount > 0
                          ? 'Клієнта додано в кампанію обдзвону!'
                          : 'Цей клієнт уже є в обраній кампанії.'
                      );
                    }
                    setPushModalOpen(false);
                  } finally {
                    setPushing(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {pushing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Додати
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
