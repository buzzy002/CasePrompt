import type { Request } from 'express';
import {
  DEFAULT_RATE_LIMITS,
  RATE_LIMIT_GROUPS,
  throttlerOptions,
  trackerOf,
} from './rate-limit.js';

describe('rate limits', () => {
  it('API-012: the default limits are those of the table', () => {
    expect(DEFAULT_RATE_LIMITS).toEqual({
      register: { limit: 5, ttl: 15 * 60_000 },
      login: { limit: 5, ttl: 60_000 },
      turns: { limit: 20, ttl: 60_000 },
      games: { limit: 10, ttl: 60_000 },
      checkout: { limit: 5, ttl: 15 * 60_000 },
    });
  });

  it('API-012: a signed-in request is counted per user, any other per IP', () => {
    const req = (user: unknown) =>
      ({ ip: '203.0.113.7', user }) as unknown as Request;
    expect(trackerOf(req({ id: 'u1' }))).toBe('user:u1');
    expect(trackerOf(req(null))).toBe('ip:203.0.113.7');
    expect(trackerOf(req(undefined))).toBe('ip:203.0.113.7');
  });

  it('API-012: one named throttler per group, keyed by group and client, not by route', () => {
    const options = throttlerOptions(DEFAULT_RATE_LIMITS);
    if (Array.isArray(options)) throw new Error('expected an options object');
    expect(options.throttlers.map((t) => t.name)).toEqual([
      ...RATE_LIMIT_GROUPS,
    ]);
    expect(options.generateKey?.({} as never, 'ip:1.2.3.4', 'login')).toBe(
      'login:ip:1.2.3.4',
    );
  });
});
