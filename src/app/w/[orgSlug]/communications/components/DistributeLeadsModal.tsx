'use client';

import type { FormEvent } from 'react';
import { Loader2, Users, X } from 'lucide-react';
import type { CallCampaignRow, TeamMemberOption } from './types';

interface DistributeLeadsModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  campaigns: CallCampaignRow[];
  distCampaignId: string;
  onChangeCampaignId: (v: string) => void;
  distLimitPerManager: string;
  onChangeLimitPerManager: (v: string) => void;
  teamMembers: TeamMemberOption[];
  distSelectedUsers: string[];
  onToggleUser: (userId: string) => void;
  distributing: boolean;
  inputCls: string;
}

export function DistributeLeadsModal({
  open,
  onClose,
  onSubmit,
  campaigns,
  distCampaignId,
  onChangeCampaignId,
  distLimitPerManager,
  onChangeLimitPerManager,
  teamMembers,
  distSelectedUsers,
  onToggleUser,
  distributing,
  inputCls,
}: DistributeLeadsModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="ios-glass w-full max-w-md space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <Users className="h-5 w-5 text-amber-500" />
            Розподілити нерозібрані ліди
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Кампанія
          </label>
          <select
            value={distCampaignId}
            onChange={(e) => onChangeCampaignId(e.target.value)}
            className={inputCls}
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Ліміт контактів на 1 менеджера
          </label>
          <input
            type="number"
            min={1}
            value={distLimitPerManager}
            onChange={(e) => onChangeLimitPerManager(e.target.value)}
            placeholder="Напр. 100 (порожньо = усі)"
            className={inputCls}
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
            Менеджери:
          </p>
          {teamMembers.map((m) => {
            const checked = distSelectedUsers.includes(m.userId);
            return (
              <label
                key={m.userId}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs font-semibold dark:border-white/10"
              >
                <span>{m.name}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleUser(m.userId)}
                />
              </label>
            );
          })}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={distributing || distSelectedUsers.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {distributing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Розподілити порівну
          </button>
        </div>
      </form>
    </div>
  );
}
