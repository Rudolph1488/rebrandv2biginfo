/**
 * Normalizes Ukrainian and international phone numbers to digits-only format
 * (e.g. "067 123-45-67" -> "380671234567") for deduplication and messenger deep-links.
 */
export function normalizePhoneDigits(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 9) return null;
  if (digits.length === 9 && !digits.startsWith('0')) {
    return `380${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    return `38${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('80')) {
    return `3${digits}`;
  }
  return digits;
}

export function formatE164Phone(raw?: string | null): string | null {
  const norm = normalizePhoneDigits(raw);
  return norm ? `+${norm}` : null;
}
