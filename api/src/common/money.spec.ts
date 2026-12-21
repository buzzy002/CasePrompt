import { toPrice, ZERO_PRICE } from './money.js';

describe('toPrice', () => {
  it('API-006: prices always have 2 decimals', () => {
    expect(toPrice('4.99')).toBe('4.99');
    expect(toPrice('5')).toBe('5.00');
    expect(toPrice('5.5')).toBe('5.50');
    expect(toPrice('0.10')).toBe('0.10');
    expect(toPrice('120.00')).toBe('120.00');
    expect(ZERO_PRICE).toBe('0.00');
  });

  it('API-006: extra decimals are rounded half-up, without floating point', () => {
    expect(toPrice('4.994')).toBe('4.99');
    expect(toPrice('4.995')).toBe('5.00');
    expect(toPrice('1.005')).toBe('1.01');
    expect(toPrice('9999999999999999.999')).toBe('10000000000000000.00');
  });

  it('API-006: refuses anything that is not a decimal number', () => {
    expect(() => toPrice('abc')).toThrow();
    expect(() => toPrice('-1')).toThrow();
  });
});
