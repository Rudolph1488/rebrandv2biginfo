import { beforeEach, describe, expect, it } from 'vitest';
import {
  checkRateLimit,
  getClientIp,
  resetRateLimitStore,
} from '../rateLimit';

describe('rateLimit', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it('allows requests within limit and blocks once exceeded', () => {
    const opts = { limit: 3, windowMs: 60_000 };
    const t0 = 1_000_000;

    expect(checkRateLimit('k1', opts, t0)).toMatchObject({
      allowed: true,
      remaining: 2,
    });
    expect(checkRateLimit('k1', opts, t0 + 100)).toMatchObject({
      allowed: true,
      remaining: 1,
    });
    expect(checkRateLimit('k1', opts, t0 + 200)).toMatchObject({
      allowed: true,
      remaining: 0,
    });

    const blocked = checkRateLimit('k1', opts, t0 + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(59);
  });

  it('resets window after windowMs elapses', () => {
    const opts = { limit: 1, windowMs: 10_000 };
    const t0 = 2_000_000;

    expect(checkRateLimit('k2', opts, t0).allowed).toBe(true);
    expect(checkRateLimit('k2', opts, t0 + 500).allowed).toBe(false);
    expect(checkRateLimit('k2', opts, t0 + 10_001).allowed).toBe(true);
  });

  it('extracts client ip from x-forwarded-for or x-real-ip', () => {
    const req1 = new Request('https://example.com', {
      headers: { 'x-forwarded-for': '203.0.113.10, 10.0.0.1' },
    });
    expect(getClientIp(req1)).toBe('203.0.113.10');

    const req2 = new Request('https://example.com', {
      headers: { 'x-real-ip': '198.51.100.7' },
    });
    expect(getClientIp(req2)).toBe('198.51.100.7');

    const req3 = new Request('https://example.com');
    expect(getClientIp(req3)).toBe('unknown');
  });
});
