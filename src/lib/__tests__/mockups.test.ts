import { describe, expect, it } from 'vitest';
import { applyMockupUrlsToAttributes, extractMockupUrls } from '../mockups';

describe('mockups', () => {
  it('extracts single legacy mockup and deduplicates multi-mockup array', () => {
    expect(extractMockupUrls(null)).toEqual([]);
    expect(extractMockupUrls({ Макет: 'https://a.com/1.webp' })).toEqual([
      'https://a.com/1.webp',
    ]);

    const multi = extractMockupUrls({
      Макет: 'https://a.com/1.webp',
      Макети: JSON.stringify([
        'https://a.com/1.webp',
        'https://a.com/2.webp',
      ]),
    });
    expect(multi).toEqual(['https://a.com/1.webp', 'https://a.com/2.webp']);
  });

  it('ignores malformed JSON gracefully', () => {
    expect(
      extractMockupUrls({
        Макет: 'https://a.com/1.webp',
        Макети: '{broken',
      })
    ).toEqual(['https://a.com/1.webp']);
  });

  it('applies and clears mockup attributes cleanly without mutating input', () => {
    const original = { Колір: 'Чорний', Макет: 'old', Макети: '["old","x"]' };
    const single = applyMockupUrlsToAttributes(original, ['https://a.com/new.webp']);
    expect(single).toEqual({ Колір: 'Чорний', Макет: 'https://a.com/new.webp' });
    expect(original.Макет).toBe('old');

    const cleared = applyMockupUrlsToAttributes(single, []);
    expect(cleared).toEqual({ Колір: 'Чорний' });
  });
});
