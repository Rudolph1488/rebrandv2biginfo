/**
 * Extracts all attached mockup URLs from an order_item's attributes JSON.
 * Supports both legacy single `Макет` and multi-mockup `Макети` JSON array.
 */
export function extractMockupUrls(
  attributes?: Record<string, unknown> | null
): string[] {
  if (!attributes || typeof attributes !== 'object') return [];
  const urls: string[] = [];

  const rawList = attributes['Макети'];
  if (typeof rawList === 'string' && rawList.trim()) {
    try {
      const parsed = JSON.parse(rawList);
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          if (typeof u === 'string' && u.trim() && !urls.includes(u.trim())) {
            urls.push(u.trim());
          }
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const single = attributes['Макет'];
  if (
    typeof single === 'string' &&
    single.trim() &&
    !urls.includes(single.trim())
  ) {
    urls.unshift(single.trim());
  }

  return urls;
}

/**
 * Writes an updated list of mockup URLs into a cloned attributes object.
 */
export function applyMockupUrlsToAttributes(
  attributes: Record<string, string> | null | undefined,
  urls: string[]
): Record<string, string> {
  const next: Record<string, string> = { ...(attributes || {}) };
  const clean = Array.from(
    new Set(urls.map((u) => u.trim()).filter(Boolean))
  );

  if (clean.length === 0) {
    delete next['Макет'];
    delete next['Макети'];
  } else {
    next['Макет'] = clean[0];
    if (clean.length > 1) {
      next['Макети'] = JSON.stringify(clean);
    } else {
      delete next['Макети'];
    }
  }

  return next;
}
