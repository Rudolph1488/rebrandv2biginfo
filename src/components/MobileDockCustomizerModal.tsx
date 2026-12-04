'use client';

import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Grid,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface DockNavItem {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
}

interface MobileDockCustomizerModalProps {
  onClose: () => void;
  availableItems: DockNavItem[];
  selectedKeys: string[];
  onSave: (keys: string[]) => void;
  onReset: () => void;
  primaryColor: string;
}

const MAX_DOCK_ITEMS = 4;

export function MobileDockCustomizerModal({
  onClose,
  availableItems,
  selectedKeys,
  onSave,
  onReset,
  primaryColor,
}: MobileDockCustomizerModalProps) {
  const [draftKeys, setDraftKeys] = useState<string[]>(selectedKeys);

  const itemMap = new Map(availableItems.map((i) => [i.key, i]));
  const selectedItems = draftKeys
    .map((k) => itemMap.get(k))
    .filter((i): i is DockNavItem => Boolean(i));

  const toggleKey = (key: string) => {
    setDraftKeys((prev) => {
      if (prev.includes(key)) {
        return prev.filter((k) => k !== key);
      }
      if (prev.length >= MAX_DOCK_ITEMS) {
        return [...prev.slice(1), key];
      }
      return [...prev, key];
    });
  };

  const moveKey = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftKeys.length) return;
    const next = [...draftKeys];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraftKeys(next);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ios-glass flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] !bg-white/95 shadow-2xl dark:!bg-[#0d1220]/95 sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-500" />
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Швидке меню телефону
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Оберіть до <strong>{MAX_DOCK_ITEMS} розділів</strong>, які будуть
            завжди під рукою в нижній панелі (5-та кнопка «Меню» залишається
            завжди).
          </p>

          {/* Live Preview */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-2 dark:border-white/10 dark:bg-white/[0.04]">
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Попередній перегляд
            </p>
            <div className="flex h-14 items-center justify-around rounded-xl bg-white px-1 shadow-xs dark:bg-[#0e121b]">
              {selectedItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.key}
                    className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <Icon
                      className="h-4 w-4"
                      style={{ color: primaryColor }}
                    />
                    <span className="max-w-[60px] truncate">{item.label}</span>
                  </div>
                );
              })}
              <div className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-400">
                <Grid className="h-4 w-4" />
                <span>Меню</span>
              </div>
            </div>
          </div>

          {/* Selected Order */}
          {selectedItems.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Порядок ({selectedItems.length}/{MAX_DOCK_ITEMS})
              </p>
              <div className="space-y-1">
                {selectedItems.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-xl border border-indigo-200/70 bg-indigo-50/60 px-3 py-2 text-xs font-bold text-slate-800 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-white"
                    >
                      <span className="flex items-center gap-2">
                        <Icon
                          className="h-3.5 w-3.5"
                          style={{ color: primaryColor }}
                        />
                        {item.label}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveKey(idx, -1)}
                          className="rounded-lg p-1 text-slate-500 hover:bg-white/80 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-white/10"
                          title="Вгору"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedItems.length - 1}
                          onClick={() => moveKey(idx, 1)}
                          className="rounded-lg p-1 text-slate-500 hover:bg-white/80 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-white/10"
                          title="Вниз"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Available Items Grid */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Доступні розділи
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {availableItems.map((item) => {
                const Icon = item.icon;
                const active = draftKeys.includes(item.key);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleKey(item.key)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-500/60 dark:bg-indigo-500/20 dark:text-white'
                        : 'border-slate-200/80 bg-white/60 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 px-5 py-3.5 dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Скинути
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
            >
              Скасувати
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draftKeys);
                onClose();
              }}
              className="rounded-xl px-5 py-2 text-xs font-bold text-white shadow-xs"
              style={{ backgroundColor: primaryColor }}
            >
              Зберегти
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
