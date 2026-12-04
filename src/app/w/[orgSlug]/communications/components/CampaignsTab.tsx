'use client';

import { ArrowRight, Clock, PhoneCall, Trash2 } from 'lucide-react';
import type { CallCampaignRow, CallLeadRow } from './types';

interface CampaignsTabProps {
  campaigns: CallCampaignRow[];
  leads: CallLeadRow[];
  isAdmin: boolean;
  primaryColor: string;
  onOpenCampaign: (campaignId: string) => void;
  onDeleteCampaign: (campaign: CallCampaignRow) => void;
  onOpenPlacesModal: (campaignId: string) => void;
  onOpenImportModal: (campaignId: string) => void;
}

export function CampaignsTab({
  campaigns,
  leads,
  isAdmin,
  primaryColor,
  onOpenCampaign,
  onDeleteCampaign,
  onOpenPlacesModal,
  onOpenImportModal,
}: CampaignsTabProps) {
  if (campaigns.length === 0) {
    return (
      <div className="ios-glass rounded-[28px] p-12 text-center">
        <PhoneCall className="mx-auto h-10 w-10 text-indigo-400/60" />
        <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
          Ще немає жодної кампанії обдзвону
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Натисніть «Нова кампанія», щоб створити базу під конкретну нішу та скрипт.
        </p>
      </div>
    );
  }

  const leadsByCampaign = new Map<string, CallLeadRow[]>();
  for (const l of leads) {
    const arr = leadsByCampaign.get(l.campaign_id);
    if (arr) arr.push(l);
    else leadsByCampaign.set(l.campaign_id, [l]);
  }
  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {campaigns.map((c) => {
        const cLeads = leadsByCampaign.get(c.id) ?? [];
        const total = cLeads.length;
        const processed = cLeads.filter(
          (l) => l.attempts_count > 0 || l.status !== 'new'
        ).length;
        const queueCount = cLeads.filter(
          (l) =>
            l.status === 'new' ||
            l.status === 'no_answer' ||
            l.status === 'callback'
        ).length;
        const warmCount = cLeads.filter(
          (l) => l.status === 'interested' || l.status === 'converted'
        ).length;
        const progressPct =
          total > 0 ? Math.round((processed / total) * 100) : 0;
        const isOverdue = Boolean(
          c.deadline && c.deadline < todayStr && queueCount > 0
        );

        return (
          <div
            key={c.id}
            onClick={() => onOpenCampaign(c.id)}
            className="ios-glass flex cursor-pointer flex-col justify-between rounded-[28px] p-5 transition hover:-translate-y-0.5 active:scale-[0.99]"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                      {c.name}
                    </h3>
                    {c.category && (
                      <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
                        {c.category}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-medium">
                    <span className="text-slate-500 dark:text-slate-400">
                      Створено{' '}
                      {new Date(c.created_at).toLocaleDateString('uk-UA', {
                        timeZone: 'Europe/Kyiv',
                      })}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono font-bold ${
                        isOverdue
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : c.deadline
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-slate-900/[0.06] text-slate-500 dark:bg-white/10 dark:text-slate-400'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {c.deadline
                        ? `До ${c.deadline.split('-').reverse().join('.')}`
                        : 'Без дедлайну'}
                    </span>
                  </div>
                </div>
                <div
                  className="flex shrink-0 items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    {progressPct}%
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      title="Видалити кампанію"
                      onClick={() => onDeleteCampaign(c)}
                      className="rounded-xl p-1.5 text-slate-400 transition hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-3.5">
                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span>
                    Опрацьовано: {processed} з {total}
                  </span>
                  <span>В черзі: {queueCount}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/[0.07] dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Mini KPI grid */}
              <div className="mt-3.5 grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                  <p className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                    {total}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    Дзвінків
                  </p>
                </div>
                <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                  <p className="font-mono text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                    {processed}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    Опрацьов.
                  </p>
                </div>
                <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                  <p className="font-mono text-sm font-extrabold text-amber-600 dark:text-amber-400">
                    {queueCount}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    Залиш.
                  </p>
                </div>
                <div className="rounded-xl bg-white/55 py-2 dark:bg-white/[0.04]">
                  <p className="font-mono text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                    {warmCount}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    Теплі
                  </p>
                </div>
              </div>
            </div>

            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.06] pt-3 dark:border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenPlacesModal(c.id)}
                      className="rounded-xl border border-slate-900/10 bg-white/75 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                    >
                      + Google Maps
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenImportModal(c.id)}
                      className="rounded-xl border border-slate-900/10 bg-white/75 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
                    >
                      + Імпорт CSV
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenCampaign(c.id)}
                className="inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
                style={{ backgroundColor: primaryColor }}
              >
                Відкрити <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
