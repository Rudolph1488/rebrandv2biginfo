import { describe, expect, it } from 'vitest';
import { formatE164Phone, normalizePhoneDigits } from '../phone';

describe('phone normalization', () => {
  it('normalizes Ukrainian 10-digit 0xx numbers to 380xx', () => {
    expect(normalizePhoneDigits('067 123-45-67')).toBe('380671234567');
    expect(formatE164Phone('0506594124')).toBe('+380506594124');
  });

  it('normalizes 9-digit numbers without leading 0', () => {
    expect(normalizePhoneDigits('991234567')).toBe('380991234567');
  });

  it('normalizes 11-digit 80xx numbers', () => {
    expect(normalizePhoneDigits('80671234567')).toBe('380671234567');
  });

  it('returns null for too short or empty inputs', () => {
    expect(normalizePhoneDigits('')).toBeNull();
    expect(normalizePhoneDigits('12345')).toBeNull();
  });
});
