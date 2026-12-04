'use client';

import type { FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import type { TeamMemberOption } from './types';

interface NewCampaignModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  campName: string;
  onChangeName: (v: string) => void;
  campDeadline: string;
  onChangeDeadline: (v: string) => void;
  campCategory: string;
  onChangeCategory: (v: string) => void;
  campScript: string;
  onChangeScript: (v: string) => void;
  campKp: string;
  onChangeKp: (v: string) => void;
  teamMembers: TeamMemberOption[];
  campAssignedUsers: string[];
  onToggleAssignedUser: (userId: string) => void;
  savingCampaign: boolean;
  primaryColor: string;
  inputCls: string;
}

export function NewCampaignModal({
  open,
  onClose,
  onSubmit,
  campName,
  onChangeName,
  campDeadline,
  onChangeDeadline,
  campCategory,
  onChangeCategory,
  campScript,
  onChangeScript,
  campKp,
  onChangeKp,
  teamMembers,
  campAssignedUsers,
  onToggleAssignedUser,
  savingCampaign,
  primaryColor,
  inputCls,
}: NewCampaignModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="ios-glass w-full max-w-lg space-y-4 rounded-t-[28px] !bg-white/95 p-6 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Нова кампанія обдзвону
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              Назва кампанії *
            </label>
            <input
              required
              value={campName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Напр. Стоматології Київ"
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              Дедлайн (доки дзвонимо)
            </label>
            <input
              type="date"
              value={campDeadline}
              onChange={(e) => onChangeDeadline(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Категорія / Ніша (для аналітики)
          </label>
          <input
            value={campCategory}
            onChange={(e) => onChangeCategory(e.target.value)}
            placeholder="Напр. Стоматології, Готелі, HoReCa, ІТ-компанії"
            className={inputCls}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Скрипт розмови для менеджерів
          </label>
          <textarea
            rows={4}
            value={campScript}
            onChange={(e) => onChangeScript(e.target.value)}
            placeholder="Привітання, суть пропозиції, ключові питання..."
            className={inputCls}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
            Шаблон КП для Telegram / Viber (кнопка «Копіювати КП»)
          </label>
          <textarea
            rows={3}
            value={campKp}
            onChange={(e) => onChangeKp(e.target.value)}
            placeholder="Добрий день! Надсилаємо пропозицію по брендованому одягу..."
            className={inputCls}
          />
        </div>

        {teamMembers.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
              Хто має доступ (менеджери)
            </label>
            <div className="grid max-h-36 gap-1.5 overflow-y-auto rounded-2xl border border-slate-200/70 bg-white/50 p-2.5 dark:border-white/10 dark:bg-slate-900/40 sm:grid-cols-2">
              {teamMembers.map((m) => {
                const checked = campAssignedUsers.includes(m.userId);
                return (
                  <label
                    key={m.userId}
                    className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-900/5 dark:text-slate-200 dark:hover:bg-white/5"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleAssignedUser(m.userId)}
                      className="h-3.5 w-3.5 rounded accent-indigo-600"
                    />
                    <span className="truncate">{m.name}</span>
                  </label>
                );
              })}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Менеджери бачать лише кампанії, до яких їх додано (адмін бачить усі).
            </p>
          </div>
        )}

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
            disabled={savingCampaign}
            className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white"
            style={{ backgroundColor: primaryColor }}
          >
            {savingCampaign && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Створити кампанію
          </button>
        </div>
      </form>
    </div>
  );
}
