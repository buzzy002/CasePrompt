import { AppException } from '../common/errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { type Figures, toDailyCosts } from './admin-costs.service.js';
import { callsQuerySchema, costsQuerySchema } from './admin.schemas.js';
import { costRange } from './cost-range.js';

const NOW = new Date('2026-12-22T23:30:00Z');

function errorOf(fn: () => unknown): AppException {
  try {
    fn();
  } catch (error) {
    return error as AppException;
  }
  throw new Error('Nothing was thrown.');
}

describe('costRange', () => {
  it('OPS-020: by default, today (UTC) and the 29 days before it', () => {
    const range = costRange({}, NOW);
    expect(range).toMatchObject({ from: '2026-11-23', to: '2026-12-22' });
    expect(range.days).toHaveLength(30);
    expect(range.start.toISOString()).toBe('2026-11-23T00:00:00.000Z');
    expect(range.end.toISOString()).toBe('2026-12-22T23:59:59.999Z');
  });

  it('OPS-020: without `from`, it is `to` minus 29 days; without `to`, today', () => {
    expect(costRange({ to: '2026-03-01' }, NOW).from).toBe('2026-01-31');
    expect(costRange({ from: '2026-12-20' }, NOW).days).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ]);
  });

  it('OPS-020: both ends are included, so one day is a valid range', () => {
    expect(
      costRange({ from: '2028-02-29', to: '2028-02-29' }, NOW).days,
    ).toEqual(['2028-02-29']);
  });

  it('OPS-020: `to` before `from` gives VALIDATION_FAILED, also with the default `to`', () => {
    for (const query of [
      { from: '2026-12-02', to: '2026-12-01' },
      { from: '2026-12-23' },
    ]) {
      const error = errorOf(() => costRange(query, NOW));
      expect(error.code).toBe('VALIDATION_FAILED');
      expect(error.getStatus()).toBe(400);
    }
  });

  it('OPS-020: 366 days counting both ends are accepted, 367 are not', () => {
    expect(
      costRange({ from: '2028-01-01', to: '2028-12-31' }, NOW).days,
    ).toHaveLength(366);
    expect(
      errorOf(() => costRange({ from: '2028-01-01', to: '2029-01-01' }, NOW))
        .code,
    ).toBe('VALIDATION_FAILED');
  });
});

describe('costsQuerySchema', () => {
  it.each([
    '2026-02-30',
    '2026-13-01',
    '2026-1-1',
    '2026-12-01T00:00:00Z',
    '0000-01-01',
    'today',
    '',
  ])('API-003, API-006: %j is not a day', (from) => {
    expect(costsQuerySchema.safeParse({ from }).success).toBe(false);
  });

  it('API-003: unknown and repeated parameters are refused', () => {
    expect(costsQuerySchema.safeParse({ day: '2026-12-01' }).success).toBe(
      false,
    );
    expect(
      costsQuerySchema.safeParse({ to: ['2026-12-01', '2026-12-02'] }).success,
    ).toBe(false);
  });
});

describe('callsQuerySchema', () => {
  it('OPS-013: limit is 1 to 100, 50 by default', () => {
    expect(callsQuerySchema.parse({})).toEqual({ limit: 50 });
    expect(callsQuerySchema.parse({ limit: '1' }).limit).toBe(1);
    expect(callsQuerySchema.parse({ limit: '100' }).limit).toBe(100);
    for (const limit of ['0', '101', '-1', '1.5', '1e1', '', 'all']) {
      expect(callsQuerySchema.safeParse({ limit }).success).toBe(false);
    }
  });

  it('OPS-013: a malformed cursor is refused', () => {
    expect(callsQuerySchema.safeParse({ cursor: 'abc' }).success).toBe(false);
    expect(callsQuerySchema.safeParse({ cursor: '' }).success).toBe(false);
  });
});

describe('toDailyCosts', () => {
  const figures = (costEur: string): Figures => ({
    calls: 2,
    failedCalls: 1,
    tokensIn: 10,
    tokensOut: 5,
    costEur: new Prisma.Decimal(costEur),
  });

  it('OPS-022, DATA-008: empty days are zeros and the totals are exact Decimal sums', () => {
    const view = toDailyCosts(
      ['2026-12-01', '2026-12-02', '2026-12-03'],
      new Map([
        ['2026-12-01', figures('0.10000000')],
        ['2026-12-03', figures('0.20000001')],
      ]),
    );
    expect(view.perDay[1]).toEqual({
      date: '2026-12-02',
      calls: 0,
      failedCalls: 0,
      tokensIn: 0,
      tokensOut: 0,
      costEur: '0.00000000',
    });
    expect(view.totals).toEqual({
      calls: 4,
      failedCalls: 2,
      tokensIn: 20,
      tokensOut: 10,
      costEur: '0.30000001',
    });
  });
});
