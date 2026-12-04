'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Clock, Copy, FileText, Search, Tag } from 'lucide-react';
import { ScriptRenderer } from './ScriptRenderer';
import { STATUS_META, type CallCampaignRow, type CallLeadRow, type LeadStatus } from './types';

interface ContactsListTabProps {
  orgSlug: string;
  primaryColor: string;
  selectedCampaignId: string;
  campaignMap: Map<string, CallCampaignRow>;
  copiedKey: string | null;
  onCopyText: (key: string, value: string) => void;
  onSwitchToDialer: () => void;
  search: string;
  onChangeSearch: (v: string) => void;
  statusFilter: 'all' | LeadStatus;
  onChangeStatusFilter: (v: 'all' | LeadStatus) => void;
  categoryFilter: string;
  onChangeCategoryFilter: (v: string) => void;
  availableCategories: Array<{ name: string; count: number }>;
  filteredListLeads: CallLeadRow[];
  memberNameMap: Map<string, string>;
  onSelectLeadForDialer: (lead: CallLeadRow) => void;
}

export function ContactsListTab({
  orgSlug,
  primaryColor,
  selectedCampaignId,
  campaignMap,
  copiedKey,
  onCopyText,
  onSwitchToDialer,
  search,
  onChangeSearch,
  statusFilter,
  onChangeStatusFilter,
  categoryFilter,
  onChangeCategoryFilter,
  availableCategories,
  filteredListLeads,
  memberNameMap,
  onSelectLeadForDialer,
}: ContactsListTabProps) {
  const [visibleLimit, setVisibleLimit] = useState(50);

  const resolveLeadCategory = (lead: CallLeadRow) =>
    lead.category?.trim() ||
    campaignMap.get(lead.campaign_id)?.category?.trim() ||
    '';

  const visibleLeads = filteredListLeads.slice(0, visibleLimit);
  const remainingCount = Math.max(0, filteredListLeads.length - visibleLeads.length);

  return (
    <div className="space-y-4">
      {selectedCampaignId !== 'all' && (() => {
        const activeCamp = campaignMap.get(selectedCampaignId);
        if (!activeCamp) return null;
        return (
          <div className="ios-glass space-y-3 rounded-[26px] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                  <FileText className="h-4 w-4 text-indigo-500" />
                  Скрипт кампанії «{activeCamp.name}»
                </h3>
                {activeCamp.deadline && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    <Clock className="h-3 w-3" />
                    Дедлайн: {activeCamp.deadline.split('-').reverse().join('.')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {activeCamp.kp_template && (
                  <button
                    type="button"
                    onClick={() =>
                      onCopyText('camp-kp', activeCamp.kp_template || '')
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/15 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-500/25 dark:text-indigo-300"
                  >
                    {copiedKey === 'camp-kp' ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> КП скопійовано
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Копіювати КП
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSwitchToDialer}
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  Конвеєр дзвінків <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <ScriptRenderer script={activeCamp.script} />
          </div>
        );
      })()}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Пошук за компанією, категорією, телефоном, містом..."
            className="ios-glass w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none dark:text-white"
          />
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ['all', 'Усі'],
              ['new', 'Нові'],
              ['no_answer', 'Недодзвон'],
              ['callback', 'Передзвонити'],
              ['interested', 'Цікавить'],
              ['rejected', 'Відмова'],
              ['converted', 'Клієнти'],
            ] as Array<['all' | LeadStatus, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeStatusFilter(key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === key
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'ios-glass text-slate-700 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {availableCategories.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="inline-flex shrink-0 items-center gap-1 pr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Tag className="h-3 w-3" /> Категорія:
          </span>
          <button
            type="button"
            onClick={() => onChangeCategoryFilter('all')}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
              categoryFilter === 'all'
                ? 'bg-indigo-600 text-white'
                : 'ios-glass text-slate-700 dark:text-slate-200'
            }`}
          >
            Усі
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => onChangeCategoryFilter(cat.name)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                categoryFilter === cat.name
                  ? 'bg-indigo-600 text-white'
                  : 'ios-glass text-slate-700 dark:text-slate-200'
              }`}
            >
              {cat.name}{' '}
              <span className="opacity-70">({cat.count})</span>
            </button>
          ))}
        </div>
      )}

      <div className="ios-glass overflow-hidden rounded-[26px]">
        {filteredListLeads.length === 0 ? (
          <div className="p-10 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            Контактів за цим фільтром не знайдено.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-900/[0.06] bg-white/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Компанія</th>
                  <th className="px-4 py-3">Категорія</th>
                  <th className="px-4 py-3">Телефон</th>
                  <th className="px-4 py-3">Місто / Адреса</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3">Менеджер</th>
                  <th className="px-4 py-3 text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/10">
                {visibleLeads.map((l) => {
                  const cat = resolveLeadCategory(l);
                  return (
                    <tr
                      key={l.id}
                      className="list-row-auto transition hover:bg-white/60 dark:hover:bg-white/[0.04]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {l.company_name}
                        </p>
                        {l.notes && (
                          <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                            {l.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {cat ? (
                          <span className="inline-flex items-center rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                            {cat}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {l.phone || '—'}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {l.city || l.address || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_META[l.status].badgeCls}`}
                        >
                          {STATUS_META[l.status].label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {l.assigned_to
                          ? memberNameMap.get(l.assigned_to) || 'Менеджер'
                          : 'Не призначено'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {l.converted_client_id && (
                            <Link
                              href={`/w/${orgSlug}/clients/${l.converted_client_id}`}
                              className="rounded-xl bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                            >
                              Досьє
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectLeadForDialer(l)}
                            className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-semibold text-white dark:bg-white/15"
                          >
                            Подзвонити
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {remainingCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.06] bg-white/40 px-4 py-3 text-xs dark:border-white/10 dark:bg-white/[0.02]">
                <span className="text-slate-500 dark:text-slate-400">
                  Показано {visibleLeads.length} з {filteredListLeads.length}
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 50)}
                  className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:brightness-110 dark:bg-white/15"
                >
                  Показати ще {Math.min(50, remainingCount)}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
