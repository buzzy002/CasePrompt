import { defaultConstants } from '../../test/factories/db.js';
import { monthlyLimit, utcMonthBounds } from './quota.service.js';

describe('utcMonthBounds', () => {
  it('OPS-001: the current calendar month in UTC, from its first instant to the next month', () => {
    const { start, end } = utcMonthBounds(new Date('2026-12-19T10:00:00Z'));
    expect(start.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(end.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('OPS-001: uses UTC, not local time, at the edge of a month', () => {
    const last = utcMonthBounds(new Date('2027-01-31T23:59:59.999Z'));
    expect(last.start.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    const first = utcMonthBounds(new Date('2027-02-01T00:00:00.000Z'));
    expect(first.start.toISOString()).toBe('2027-02-01T00:00:00.000Z');
    expect(first.end.toISOString()).toBe('2027-03-01T00:00:00.000Z');
  });
});

describe('monthlyLimit', () => {
  const constants = {
    ...defaultConstants(),
    QUOTA_FREE_GAMES_PER_MONTH: 4,
    QUOTA_PREMIUM_GAMES_PER_MONTH: 40,
  };

  it('OPS-002: FREE players get QUOTA_FREE_GAMES_PER_MONTH from the config module', () => {
    expect(monthlyLimit({ role: 'PLAYER', plan: 'FREE' }, constants)).toBe(4);
  });

  it('OPS-002: PREMIUM players get QUOTA_PREMIUM_GAMES_PER_MONTH from the config module', () => {
    expect(monthlyLimit({ role: 'PLAYER', plan: 'PREMIUM' }, constants)).toBe(
      40,
    );
  });

  it('ENG-083, OPS-002: administrators have no quota, whatever their plan', () => {
    expect(
      monthlyLimit({ role: 'ADMINISTRATOR', plan: 'FREE' }, constants),
    ).toBeNull();
    expect(
      monthlyLimit({ role: 'ADMINISTRATOR', plan: 'PREMIUM' }, constants),
    ).toBeNull();
  });
});
