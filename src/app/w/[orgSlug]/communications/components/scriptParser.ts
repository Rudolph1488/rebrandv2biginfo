export type ScriptLine =
  | { kind: 'goal'; text: string }
  | { kind: 'manager'; text: string }
  | { kind: 'client'; text: string }
  | { kind: 'hint'; text: string }
  | { kind: 'objection'; clientText: string; replyText: string }
  | { kind: 'text'; text: string };

export interface ScriptBlock {
  stepNumber?: string;
  stepTitle?: string;
  lines: ScriptLine[];
}

/**
 * Normalizes raw call scripts (including glued copy-pastes from tables/Google Docs)
 * into clean structured step blocks and objection/reply pairs.
 */
export function parseScriptBlocks(script: string): ScriptBlock[] {
  const normalized = script
    .replace(/\r\n/g, '\n')
    // Break before numbered step headings like "5. Відпрацювання..."
    .replace(/([^\n])((?:\d{1,2})\.\s+[А-ЯІЇЄҐA-Z])/g, '$1\n\n$2')
    // Break glued table headers or markers
    .replace(
      /(Заперечення\s+клієнта|Відповідь\s+менеджера)/gi,
      '\n$1\n'
    )
    // Break before glued dialogue markers
    .replace(
      /([^\n])((?:Мета|Менеджер|Клієнт|Важливо|Заперечення|Підказка)\s*:)/gi,
      '$1\n$2'
    )
    // Break glued title + next capitalized word when copied from table header without newline
    .replace(/([а-яіїєґ])(Заперечення|Відповідь|Мета|Менеджер)/g, '$1\n$2')
    // Break before "(Чекаємо...)" or "(Якщо...)"
    .replace(/([^\n])(\((?:Чекаємо|Якщо)[^)]*\))/gi, '$1\n$2')
    // Break before guillemets «...» when glued after sentence-ending punctuation or closing paren
    .replace(/([.?!):])\s*(«[^»]{4,}»)/g, '$1\n\n$2')
    // Break right after closing guillemet » if followed immediately by reply text
    .replace(/(«[^»]{4,}»)\s*([^\n])/g, '$1\n$2');

  const rawBlocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return rawBlocks.map((block) => {
    const rawLines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(
        (l) =>
          Boolean(l) &&
          !/^(?:Заперечення\s+клієнта|Відповідь\s+менеджера)$/i.test(l)
      );

    const firstLine = rawLines[0] || '';
    const stepMatch = firstLine.match(/^(\d{1,2})\.\s+(.+)$/);
    const restLines = stepMatch ? rawLines.slice(1) : rawLines;

    const lines: ScriptLine[] = [];
    for (let i = 0; i < restLines.length; i++) {
      const line = restLines[i];

      // Pair «Client objection» followed by manager reply line
      const guillemetMatch = line.match(/^«([^»]+)»$/);
      if (guillemetMatch) {
        const nextLine = restLines[i + 1];
        if (
          nextLine &&
          !/^«/.test(nextLine) &&
          !/^(?:Мета|Менеджер|Клієнт|Важливо|Заперечення|Підказка)\s*:/i.test(
            nextLine
          )
        ) {
          lines.push({
            kind: 'objection',
            clientText: guillemetMatch[1],
            replyText: nextLine,
          });
          i += 1;
          continue;
        }
        lines.push({ kind: 'client', text: `«${guillemetMatch[1]}»` });
        continue;
      }

      if (/^Мета\s*:/i.test(line)) {
        lines.push({ kind: 'goal', text: line });
      } else if (/^Менеджер\s*:/i.test(line)) {
        lines.push({
          kind: 'manager',
          text: line.replace(/^Менеджер\s*:\s*/i, ''),
        });
      } else if (/^Клієнт\s*:/i.test(line)) {
        lines.push({
          kind: 'client',
          text: line.replace(/^Клієнт\s*:\s*/i, ''),
        });
      } else if (
        /^\(Чекаємо|^\(Якщо|^Заперечення|^Підказка|^Важливо/i.test(line)
      ) {
        lines.push({ kind: 'hint', text: line });
      } else {
        lines.push({ kind: 'text', text: line });
      }
    }

    return {
      stepNumber: stepMatch?.[1],
      stepTitle: stepMatch?.[2],
      lines,
    };
  });
}
