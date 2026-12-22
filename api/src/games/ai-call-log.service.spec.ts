import { costsOf } from './ai-call-log.service.js';

describe('costsOf', () => {
  it('DATA-008, API-006: costUsd and costEur as Decimals of 8 decimals', () => {
    const { costUsd, costEur } = costsOf(0.000135, '0.86');
    expect(costUsd?.toFixed(8)).toBe('0.00013500');
    expect(costEur?.toFixed(8)).toBe('0.00011610');
  });

  it('API-006: costEur is rounded half-up to 8 decimals', () => {
    // 0.00000005 × 0.5 = 0.000000025 → 0.00000003
    expect(costsOf(0.00000005, '0.5').costEur?.toFixed(8)).toBe('0.00000003');
    // 0.00000001 × 0.86 = 0.0000000086 → 0.00000001
    expect(costsOf(0.00000001, '0.86').costEur?.toFixed(8)).toBe('0.00000001');
  });

  it('DATA-008: a cost with more than 8 decimals is stored rounded half-up', () => {
    expect(costsOf(0.000000125, '1').costUsd?.toFixed(8)).toBe('0.00000013');
  });

  it('DATA-022, AI-045: no reported cost gives both costs null', () => {
    expect(costsOf(null, '0.86')).toEqual({ costUsd: null, costEur: null });
  });

  it('DATA-022: a zero cost is a cost, not null', () => {
    const { costUsd, costEur } = costsOf(0, '0.86');
    expect(costUsd?.toFixed(8)).toBe('0.00000000');
    expect(costEur?.toFixed(8)).toBe('0.00000000');
  });
});
