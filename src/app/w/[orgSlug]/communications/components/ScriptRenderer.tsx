'use client';

export function ScriptRenderer({ script }: { script: string | null | undefined }) {
  if (!script || !script.trim()) {
    return (
      <div className="rounded-2xl border border-white/75 bg-white/55 p-4 text-xs leading-relaxed text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
        Скрипт для цієї кампанії ще не задано.
      </div>
    );
  }

  // Insert line breaks before glued markers like "Мета:", "Менеджер:", "(Чекаємо", and numbered steps "2. "
  const normalized = script
    .replace(/\r\n/g, '\n')
    .replace(/([^\n])((?:\d{1,2})\.\s+[А-ЯІЇЄҐA-Z])/g, '$1\n\n$2')
    .replace(
      /([^\n])((?:Мета|Менеджер|Клієнт|Важливо|Заперечення|Підказка)\s*:)/gi,
      '$1\n$2'
    )
    .replace(/([^\n])(\(Чекаємо[^)]*\))/gi, '$1\n$2');

  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
      {blocks.map((block, bIdx) => {
        const lines = block
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        const firstLine = lines[0] || '';
        const stepMatch = firstLine.match(/^(\d{1,2})\.\s+(.+)$/);
        const restLines = stepMatch ? lines.slice(1) : lines;

        return (
          <div
            key={bIdx}
            className="space-y-2 rounded-2xl border border-white/75 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/[0.05]"
          >
            {stepMatch && (
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-indigo-600 font-mono text-[11px] font-extrabold text-white">
                  {stepMatch[1]}
                </span>
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {stepMatch[2]}
                </h4>
              </div>
            )}

            <div className="space-y-1.5">
              {restLines.map((line, lIdx) => {
                if (/^Мета\s*:/i.test(line)) {
                  return (
                    <div
                      key={lIdx}
                      className="rounded-xl bg-teal-500/12 px-3 py-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-200"
                    >
                      🎯 {line}
                    </div>
                  );
                }
                if (/^Менеджер\s*:/i.test(line)) {
                  const speech = line.replace(/^Менеджер\s*:\s*/i, '');
                  return (
                    <div
                      key={lIdx}
                      className="rounded-xl border-l-2 border-indigo-500 bg-white/80 px-3 py-2 text-xs font-medium leading-relaxed text-slate-800 dark:bg-white/[0.06] dark:text-slate-100"
                    >
                      <span className="mr-1.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Менеджер:
                      </span>
                      {speech}
                    </div>
                  );
                }
                if (/^\(Чекаємо|^Заперечення|^Підказка|^Важливо/i.test(line)) {
                  return (
                    <p
                      key={lIdx}
                      className="rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium italic text-amber-800 dark:text-amber-200"
                    >
                      {line}
                    </p>
                  );
                }
                return (
                  <p
                    key={lIdx}
                    className="text-xs leading-relaxed text-slate-700 dark:text-slate-200"
                  >
                    {line}
                  </p>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
