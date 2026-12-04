import { describe, expect, it } from 'vitest';
import { parseScriptBlocks } from '../../app/w/[orgSlug]/communications/components/scriptParser';

describe('parseScriptBlocks', () => {
  it('splits glued table objections and replies into structured cards', () => {
    const raw =
      '5. Відпрацювання типових запереченьЗаперечення клієнтаВідповідь менеджера' +
      '«Нам нічого не треба»Зрозумів, дякую за чесність.' +
      '«У нас вже є підрядник»Це чудово, коли є перевірені люди.';

    const blocks = parseScriptBlocks(raw);
    expect(blocks[0]?.stepNumber).toBe('5');
    expect(blocks[0]?.stepTitle).toBe('Відпрацювання типових заперечень');

    const objections = blocks.flatMap((b) =>
      b.lines.filter((l) => l.kind === 'objection')
    );
    expect(objections).toEqual([
      {
        kind: 'objection',
        clientText: 'Нам нічого не треба',
        replyText: 'Зрозумів, дякую за чесність.',
      },
      {
        kind: 'objection',
        clientText: 'У нас вже є підрядник',
        replyText: 'Це чудово, коли є перевірені люди.',
      },
    ]);
  });

  it('parses goal, manager speech, and wait hints', () => {
    const raw =
      '1. ПривітанняМета: вийти на ОПРМенеджер: Добрий день!(Чекаємо відповіді)';
    const blocks = parseScriptBlocks(raw);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.stepNumber).toBe('1');
    expect(blocks[0]?.lines).toEqual([
      { kind: 'goal', text: 'Мета: вийти на ОПР' },
      { kind: 'manager', text: 'Добрий день!' },
      { kind: 'hint', text: '(Чекаємо відповіді)' },
    ]);
  });
});
