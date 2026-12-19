// Unit test of the euro conversion of the AiCall factory (no database).
import { toEur } from './ai-call.js';

describe('toEur', () => {
  it('DATA-008: costEur is costUsd × USD_TO_EUR_RATE, rounded half-up to 8 decimals (API-006)', () => {
    expect(toEur('0.00012345', '0.86')).toBe('0.00010617');
    // 0.000000005 rounds up, never to even.
    expect(toEur('0.00000001', '0.5')).toBe('0.00000001');
    expect(toEur('0.00000003', '0.5')).toBe('0.00000002');
    expect(toEur('0', '0.86')).toBe('0.00000000');
  });
});
