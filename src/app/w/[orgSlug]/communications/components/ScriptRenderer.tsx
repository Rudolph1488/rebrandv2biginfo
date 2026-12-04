'use client';

import { parseScriptBlocks } from './scriptParser';

export function ScriptRenderer({ script }: { script: string | null | undefined }) {
  if (!script || !script.trim()) {
    return (
      <div className="rounded-2xl border border-white/75 bg-white/55 p-4 text-xs leading-relaxed text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
        Скрипт для цієї кампанії ще не задано.
      </div>
    );
  }

  const blocks = parseScriptBlocks(script);

  return (
    <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
      {blocks.map((block, bIdx) => (
        <div
          key={bIdx}
          className="space-y-2 rounded-2xl border border-white/75 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/[0.05]"
        >
          {block.stepNumber && (
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-indigo-600 font-mono text-[11px] font-extrabold text-white">
                {block.stepNumber}
              </span>
              <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                {block.stepTitle}
              </h4>
            </div>
          )}

          <div className="space-y-2">
            {block.lines.map((line, lIdx) => {
              if (line.kind === 'goal') {
                return (
                  <div
                    key={lIdx}
                    className="rounded-xl bg-teal-500/12 px-3 py-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-200"
                  >
                    🎯 {line.text}
                  </div>
                );
              }
              if (line.kind === 'manager') {
                return (
                  <div
                    key={lIdx}
                    className="rounded-xl border-l-2 border-indigo-500 bg-white/80 px-3 py-2 text-xs font-medium leading-relaxed text-slate-800 dark:bg-white/[0.06] dark:text-slate-100"
                  >
                    <span className="mr-1.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Менеджер:
                    </span>
                    {line.text}
                  </div>
                );
              }
              if (line.kind === 'client') {
                return (
                  <div
                    key={lIdx}
                    className="rounded-xl border-l-2 border-rose-400 bg-rose-500/10 px-3 py-2 text-xs font-semibold leading-relaxed text-rose-900 dark:text-rose-200"
                  >
                    <span className="mr-1.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-300">
                      Клієнт:
                    </span>
                    {line.text}
                  </div>
                );
              }
              if (line.kind === 'objection') {
                return (
                  <div
                    key={lIdx}
                    className="space-y-1.5 rounded-xl border border-slate-200/80 bg-white/70 p-2.5 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="text-xs font-bold text-rose-700 dark:text-rose-300">
                      💬 «{line.clientText}»
                    </div>
                    <div className="border-l-2 border-indigo-500 pl-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                      {line.replyText}
                    </div>
                  </div>
                );
              }
              if (line.kind === 'hint') {
                return (
                  <p
                    key={lIdx}
                    className="rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium italic text-amber-800 dark:text-amber-200"
                  >
                    {line.text}
                  </p>
                );
              }
              return (
                <p
                  key={lIdx}
                  className="text-xs leading-relaxed text-slate-700 dark:text-slate-200"
                >
                  {line.text}
                </p>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
