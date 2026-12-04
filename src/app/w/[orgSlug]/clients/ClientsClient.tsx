'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import NovaPoshtaPicker from '@/components/NovaPoshtaPicker';
import type { ClientRecord, Organization } from '@/types/crm';
import {
  Search,
  Plus,
  Phone,
  Building2,
  MapPin,
  X,
  Loader2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  PhoneCall,
} from 'lucide-react';

export default function ClientsClient({
  org,
  initialClients,
  totalCount,
  currentPage,
  pageSize,
  initialSearch,
  initialSegment = '',
  segments = [],
  campaigns = [],
  canDelete,
}: {
  org: Organization;
  initialClients: ClientRecord[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  initialSearch: string;
  initialSegment?: string;
  segments?: string[];
  campaigns?: Array<{ id: string; name: string; category?: string | null }>;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [createdOrUpdatedClients, setClients] = useState<ClientRecord[]>(initialClients);
  const [searchResults, setSearchResults] = useState<{
    items: ClientRecord[];
    count: number;
  } | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [searching, setSearching] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const isSearching = search.trim().length > 0;
  const clients = isSearching && searchResults ? searchResults.items : createdOrUpdatedClients;
  const liveCount = isSearching && searchResults ? searchResults.count : totalCount;

  useEffect(() => {
    const q = search.trim();
    if (!q) return;

    const timer = setTimeout(async () => {
      setSearching(true);
      const supabase = createClient();
      let qBuilder = supabase
        .from('clients')
        .select(
          'id, org_id, contact_person, company_name, phone, email, np_city_name, np_warehouse_name, segment, client_type, edrpou, legal_address, iban, created_at',
          { count: 'exact' }
        )
        .eq('org_id', org.id)
        .or(
          `contact_person.ilike.%${q}%,phone.ilike.%${q}%,company_name.ilike.%${q}%,email.ilike.%${q}%,segment.ilike.%${q}%,edrpou.ilike.%${q}%`
        );

      if (initialSegment === '__empty__') {
        qBuilder = qBuilder.is('segment', null);
      } else if (initialSegment) {
        qBuilder = qBuilder.eq('segment', initialSegment);
      }

      const { data, count } = await qBuilder
        .order('created_at', { ascending: false })
        .limit(50);

      if (data) {
        setSearchResults({
          items: data as ClientRecord[],
          count: count ?? data.length,
        });
      }
      setSearching(false);
    }, 200);

    return () => clearTimeout(timer);
  }, [search, org.id, initialSegment]);

  const [clientType, setClientType] = useState<'b2c' | 'b2b'>('b2c');
  const [contactPerson, setContactPerson] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [edrpou, setEdrpou] = useState('');
  const [legalAddress, setLegalAddress] = useState('');
  const [iban, setIban] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [npCity, setNpCity] = useState('');
  const [npWarehouse, setNpWarehouse] = useState('');
  const [segment, setSegment] = useState(
    initialSegment && initialSegment !== '__empty__' ? initialSegment : ''
  );
  const [notes, setNotes] = useState('');

  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [pushCampaignId, setPushCampaignId] = useState(campaigns[0]?.id || '');
  const [pushing, setPushing] = useState(false);
  const [pushBanner, setPushBanner] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function goToPage(p: number) {
    const params = new URLSearchParams();
    if (initialSearch) params.set('q', initialSearch);
    if (initialSegment) params.set('segment', initialSegment);
    params.set('page', String(p));
    router.push(`/w/${org.slug}/clients?${params.toString()}`);
  }

  function selectSegment(seg: string) {
    const params = new URLSearchParams();
    if (initialSearch) params.set('q', initialSearch);
    if (seg) params.set('segment', seg);
    router.push(`/w/${org.slug}/clients?${params.toString()}`);
  }

  async function handlePushToCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!pushCampaignId) return;
    setPushing(true);
    setPushBanner(null);
    try {
      const res = await fetch('/api/communications/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'import_from_clients',
          orgId: org.id,
          campaignId: pushCampaignId,
          segment: initialSegment || '__all__',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPushBanner(data.error || 'Помилка додавання в обдзвін');
      } else {
        setPushBanner(
          `Додано в обдзвін: ${data.insertedCount} контактів (пропущено дублікатів: ${data.skippedDuplicates}).`
        );
        setPushModalOpen(false);
      }
    } finally {
      setPushing(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setCreateError(null);
    const supabase = createClient();

    const payload = {
      org_id: org.id,
      client_type: clientType,
      contact_person: contactPerson.trim() || companyName.trim(),
      company_name: companyName.trim() || null,
      edrpou: edrpou.trim() || null,
      legal_address: legalAddress.trim() || null,
      iban: iban.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      np_city_name: npCity.trim() || null,
      np_warehouse_name: npWarehouse.trim() || null,
      segment: segment.trim() || null,
      notes: notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('clients')
      .insert(payload)
      .select()
      .single();

    if (error) {
      setCreateError(error.message);
    } else if (data) {
      setClients([data as ClientRecord, ...clients]);
      setModalOpen(false);
      setContactPerson('');
      setCompanyName('');
      setPhone('');
      setEmail('');
      setNpCity('');
      setNpWarehouse('');
      setNotes('');
      router.refresh();
    }
    setSaving(false);
  }

  async function handleDelete(id: string) {
    if (!canDelete) return;
    const supabase = createClient();
    const { error } = await supabase.from('clients').delete().eq('id', id);
    if (!error) {
      setClients(clients.filter((c) => c.id !== id));
      router.refresh();
    }
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:border-white/40';

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Клієнти
          </h1>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Усього в базі: <strong className="font-mono text-slate-900 dark:text-white">{liveCount.toLocaleString('uk-UA')}</strong> контактів
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canDelete && campaigns.length > 0 && (
            <button
              type="button"
              onClick={() => setPushModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/70 bg-white/75 px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
            >
              <PhoneCall className="h-3.5 w-3.5 text-indigo-500" />
              Вибірку в обдзвін
            </button>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98] sm:w-auto"
            style={{
              backgroundColor: org.primary_color,
              boxShadow: `0 8px 20px -6px ${org.primary_color}88`,
            }}
          >
            <Plus className="h-4 w-4" /> Додати клієнта
          </button>
        </div>
      </div>

      {pushBanner && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
          <span>{pushBanner}</span>
          <button type="button" onClick={() => setPushBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Real-time Search & Audience Filter */}
      <div className="space-y-2.5">
        <div className="relative max-w-lg">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Миттєвий пошук за ПІБ, телефоном, компанією..."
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

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => selectSegment('')}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              !initialSegment
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'ios-glass text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Усі аудиторії
          </button>
          {segments.map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => selectSegment(seg)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                initialSegment === seg
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'ios-glass text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {seg}
            </button>
          ))}
          <button
            type="button"
            onClick={() => selectSegment('__empty__')}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              initialSegment === '__empty__'
                ? 'bg-slate-700 text-white'
                : 'ios-glass text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Без групи
          </button>
        </div>
      </div>

      {/* MOBILE CARDS */}
      <div className="space-y-3 md:hidden">
        {clients.length === 0 ? (
          <div className="ios-glass rounded-[26px] p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            Клієнтів не знайдено.
          </div>
        ) : (
          clients.map((c) => {
            const initial = (c.contact_person || '?').slice(0, 1).toUpperCase();
            return (
              <Link
                key={c.id}
                href={`/w/${org.slug}/clients/${c.id}`}
                className="ios-glass block rounded-[26px] p-4 transition active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white shadow-2xs"
                      style={{ backgroundColor: org.primary_color }}
                    >
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {c.client_type === 'b2b' && c.company_name
                          ? c.company_name
                          : c.contact_person}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        {c.client_type === 'b2b' && (
                          <span className="inline-block rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            B2B{c.edrpou ? ` • ${c.edrpou}` : ''}
                          </span>
                        )}
                        {c.segment && (
                          <span className="inline-block rounded-md bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                            {c.segment}
                          </span>
                        )}
                      </div>
                      {c.company_name && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                          <Building2 className="h-3 w-3 shrink-0" /> {c.company_name}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900/[0.05] text-slate-500 dark:bg-white/10 dark:text-slate-300">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </span>
                </div>

                {(c.phone || c.np_city_name || c.np_warehouse_name) && (
                  <div className="mt-3 space-y-1.5 rounded-2xl border border-white/60 bg-white/50 p-3 text-xs backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
                    {c.phone && (
                      <p className="flex items-center gap-1.5 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        <Phone className="h-3.5 w-3.5 shrink-0" /> {c.phone}
                      </p>
                    )}
                    {(c.np_city_name || c.np_warehouse_name) && (
                      <p className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>
                          {c.np_city_name}
                          {c.np_warehouse_name ? `, ${c.np_warehouse_name}` : ''}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </Link>
            );
          })
        )}
      </div>

      {/* DESKTOP TABLE */}
      <div className="ios-glass hidden overflow-hidden rounded-[26px] md:block">
        {clients.length === 0 ? (
          <div className="p-10 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            Клієнтів не знайдено.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-900/[0.06] bg-white/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Контакт / Компанія</th>
                  <th className="px-5 py-3.5">Телефон / Email</th>
                  <th className="px-5 py-3.5">Нова Пошта</th>
                  <th className="px-5 py-3.5 text-right">Досьє</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/10">
                {clients.map((c) => {
                  const initial = (c.contact_person || '?').slice(0, 1).toUpperCase();
                  return (
                    <tr
                      key={c.id}
                      onClick={() => router.push(`/w/${org.slug}/clients/${c.id}`)}
                      className="cursor-pointer transition hover:bg-white/60 dark:hover:bg-white/[0.04]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white"
                            style={{ backgroundColor: org.primary_color }}
                          >
                            {initial}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {c.client_type === 'b2b' && c.company_name
                                ? c.company_name
                                : c.contact_person}
                              {c.client_type === 'b2b' && (
                                <span className="ml-2 inline-block rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                  B2B{c.edrpou ? ` • ${c.edrpou}` : ''}
                                </span>
                              )}
                              {c.segment && (
                                <span className="ml-1.5 inline-block rounded-md bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                                  {c.segment}
                                </span>
                              )}
                            </p>
                            {c.client_type === 'b2b' && c.company_name && c.contact_person !== c.company_name ? (
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                Контакт: {c.contact_person}
                              </p>
                            ) : (
                              c.company_name && (
                                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                                  <Building2 className="h-3 w-3" /> {c.company_name}
                                </p>
                              )
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {c.phone && (
                          <p className="flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            {c.phone}
                          </p>
                        )}
                        {c.email && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {c.email}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                        {c.np_city_name || c.np_warehouse_name ? (
                          <span className="flex items-start gap-1">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>
                              {c.np_city_name}
                              {c.np_warehouse_name ? `, ${c.np_warehouse_name}` : ''}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/w/${org.slug}/clients/${c.id}`}
                            className="rounded-xl border border-slate-900/10 bg-white/70 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/20"
                          >
                            Відкрити
                          </Link>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(c.id)}
                              className="rounded-xl p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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

      {/* CREATE CLIENT BOTTOM-SHEET / MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#131722] sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Новий клієнт
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              {createError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                  Помилка збереження: {createError}
                </div>
              )}
              {/* B2C / B2B Switch */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-white/10">
                <button
                  type="button"
                  onClick={() => setClientType('b2c')}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    clientType === 'b2c'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131722] dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-300'
                  }`}
                >
                  Фізособа (B2C)
                </button>
                <button
                  type="button"
                  onClick={() => setClientType('b2b')}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    clientType === 'b2b'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131722] dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-300'
                  }`}
                >
                  Компанія / ФОП (B2B)
                </button>
              </div>

              {clientType === 'b2b' ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Назва компанії / ГО / ФОП *
                      </label>
                      <input
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder='ГО "ВІЛЬНІ КАЛУСЬКІ ЛЮДИ" або ТОВ ...'
                        className={inputCls}
                      />
                    </div>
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
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Контактна особа
                      </label>
                      <input
                        value={contactPerson}
                        onChange={(e) => setContactPerson(e.target.value)}
                        placeholder="Марків Ольга"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        IBAN (необов’язково)
                      </label>
                      <input
                        value={iban}
                        onChange={(e) => setIban(e.target.value)}
                        placeholder="UA..."
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Юридична адреса (необов’язково)
                    </label>
                    <input
                      value={legalAddress}
                      onChange={(e) => setLegalAddress(e.target.value)}
                      placeholder="м. Київ, вул. ..."
                      className={inputCls}
                    />
                  </div>
                </>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      ПІБ / Контактна особа *
                    </label>
                    <input
                      required
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      placeholder="Іван Петренко"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Компанія (необов’язково)
                    </label>
                    <input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="ТОВ Рога і Копита"
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      ЄДРПОУ / ІПН (необов’язково, потрапить у рахунок)
                    </label>
                    <input
                      value={edrpou}
                      onChange={(e) => setEdrpou(e.target.value)}
                      placeholder="44043986"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Група / Аудиторія (сегмент)
                  </label>
                  <Link
                    href={`/w/${org.slug}/settings`}
                    className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Налаштувати →
                  </Link>
                </div>
                <select
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                  className={inputCls}
                >
                  <option value="">— Без сегмента —</option>
                  {segments.map((seg) => (
                    <option key={seg} value={seg}>
                      {seg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Телефон
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+380..."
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
                    placeholder="client@mail.com"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <NovaPoshtaPicker
                  orgId={org.id}
                  city={npCity}
                  warehouse={npWarehouse}
                  onCityChange={setNpCity}
                  onWarehouseChange={setNpWarehouse}
                  cityLabel="Місто (НП)"
                  warehouseLabel="Відділення / Поштомат"
                  inputClassName={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Нотатки
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputCls}
                />
              </div>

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
                  Зберегти
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pushModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/20 bg-white p-6 shadow-2xl dark:bg-[#0e121b]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Додати аудиторію в обдзвін
              </h2>
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePushToCampaign} className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Вибірка:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {initialSegment === '__empty__'
                    ? 'Без групи'
                    : initialSegment || 'Усі клієнти'}
                </strong>{' '}
                ({liveCount} контактів). Дублікати за номером будуть автоматично пропущені.
              </p>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Кампанія обдзвону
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
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPushModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:text-slate-300"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={pushing}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  {pushing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Додати в кампанію
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
