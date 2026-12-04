'use client';

import {
  Check,
  ExternalLink,
  FileImage,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { ItemDraft } from './types';

interface OrderMockupsSectionProps {
  items: ItemDraft[];
  activeMockupIdx: number;
  onSetActiveMockupIdx: (idx: number) => void;
  dragOverMockupIdx: number | null;
  onSetDragOverMockupIdx: (idx: number | null) => void;
  uploadingMockupIdx: number | null;
  onUploadMockups: (idx: number, files: FileList) => void;
  onSaveItemMockups: (
    idx: number,
    nextUrls: string[],
    removedUrl?: string
  ) => Promise<void>;
  mockupUrlDrafts: Record<number, string>;
  onChangeMockupUrlDraft: (idx: number, val: string) => void;
  failedMockupPreviews: Record<string, boolean>;
  onMarkPreviewFailed: (url: string) => void;
}

export function OrderMockupsSection({
  items,
  activeMockupIdx,
  onSetActiveMockupIdx,
  dragOverMockupIdx,
  onSetDragOverMockupIdx,
  uploadingMockupIdx,
  onUploadMockups,
  onSaveItemMockups,
  mockupUrlDrafts,
  onChangeMockupUrlDraft,
  failedMockupPreviews,
  onMarkPreviewFailed,
}: OrderMockupsSectionProps) {
  const totalMockups = items.reduce((sum, i) => sum + i.mockupUrls.length, 0);
  const itemsWithMockup = items.filter((i) => i.mockupUrls.length > 0).length;

  return (
    <div className="ios-glass space-y-4 rounded-[26px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <FileImage className="h-4 w-4 text-indigo-500" />
            Макети до замовлення ({totalMockups})
          </h2>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Підтримується{' '}
            <kbd className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
              Ctrl+V
            </kbd>{' '}
            після{' '}
            <kbd className="rounded bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
              Win+Shift+S
            </kbd>
            , перетягування та кілька фото (перед/зад/бік). Стискається в WebP ~20 КБ.
          </p>
        </div>
        {itemsWithMockup > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <Check className="h-3 w-3" /> Готово до підтвердження
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
            Потрібен макет для підтвердження
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400">
          Додайте позицію замовлення, щоб прикріпити макет.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const urls = item.mockupUrls;
            const draftUrl = mockupUrlDrafts[idx] ?? '';
            const isActiveTarget = activeMockupIdx === idx;
            const isDragOver = dragOverMockupIdx === idx;

            return (
              <div
                key={item.id || idx}
                onClick={() => onSetActiveMockupIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverMockupIdx !== idx) {
                    onSetDragOverMockupIdx(idx);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverMockupIdx === idx) {
                    onSetDragOverMockupIdx(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  onSetDragOverMockupIdx(null);
                  onSetActiveMockupIdx(idx);
                  if (e.dataTransfer.files?.length) {
                    onUploadMockups(idx, e.dataTransfer.files);
                  }
                }}
                className={`rounded-2xl border p-3.5 transition ${
                  isDragOver
                    ? 'border-dashed border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/30 dark:border-indigo-400 dark:bg-indigo-500/15'
                    : isActiveTarget && items.length > 1
                      ? 'border-indigo-400/70 bg-white/65 dark:border-indigo-400/40 dark:bg-white/[0.06]'
                      : 'border-white/75 bg-white/55 dark:border-white/10 dark:bg-white/[0.04]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                      {items.length > 1 && isActiveTarget && (
                        <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                          Активно для Ctrl+V
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Кількість: {item.qty} шт · Макетів: {urls.length}
                    </p>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/20">
                    {uploadingMockupIdx === idx ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5 text-indigo-500" />
                    )}
                    <span>
                      {urls.length > 0 ? '+ Додати ще фото' : 'Завантажити макети'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingMockupIdx === idx}
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          onUploadMockups(idx, e.target.files);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {/* Multi-mockup thumbnail grid */}
                {urls.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {urls.map((url, mIdx) => (
                      <div
                        key={url}
                        className="group relative overflow-hidden rounded-xl border border-white/80 bg-white/75 dark:border-white/10 dark:bg-black/30"
                      >
                        <div className="flex items-center justify-between border-b border-slate-900/[0.06] px-2 py-1 text-[10px] dark:border-white/10">
                          <span className="font-mono font-bold text-slate-500">
                            #{mIdx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Відкрити"
                              className="rounded p-0.5 text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <button
                              type="button"
                              title="Видалити макет"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSaveItemMockups(
                                  idx,
                                  urls.filter((u) => u !== url),
                                  url
                                );
                              }}
                              className="rounded p-0.5 text-slate-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        {!failedMockupPreviews[url] ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-1.5"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`Макет #${mIdx + 1} ${item.name}`}
                              onError={() => onMarkPreviewFailed(url)}
                              className="h-32 w-full rounded-lg object-contain"
                            />
                          </a>
                        ) : (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-20 items-center justify-center px-2 text-center text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Відкрити файл ↗
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* URL Input for external links */}
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="url"
                    value={draftUrl}
                    onChange={(e) => onChangeMockupUrlDraft(idx, e.target.value)}
                    placeholder="Вставте скрін (Ctrl+V) або посилання на макет (Drive, Figma)..."
                    className="w-full rounded-xl border border-white/80 bg-white/75 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={!draftUrl.trim()}
                    onClick={async () => {
                      await onSaveItemMockups(idx, [...urls, draftUrl]);
                      onChangeMockupUrlDraft(idx, '');
                    }}
                    className="shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 dark:bg-white/15"
                  >
                    Додати
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
