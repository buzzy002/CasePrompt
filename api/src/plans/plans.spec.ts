import { defaultConstants } from '../../test/factories/db.js';
import { isValidDiscountCode, toPlanViews, toPremiumQuote } from './plans.js';

const constants = defaultConstants();

describe('toPlanViews', () => {
  it('API-025, API-055: the two PlanView of 5.3 with the defaults of 0.1', () => {
    expect(toPlanViews(constants)).toEqual([
      {
        plan: 'FREE',
        name: 'Rookie',
        gamesPerMonth: 3,
        price: '0.00',
        currency: 'EUR',
      },
      {
        plan: 'PREMIUM',
        name: 'Detective',
        gamesPerMonth: 30,
        price: '4.99',
        currency: 'EUR',
      },
    ]);
  });

  it('API-025: every value comes from the constants, the price with 2 decimals (API-006)', () => {
    const views = toPlanViews({
      ...constants,
      PLAN_FREE_NAME: 'Intern',
      PLAN_PREMIUM_NAME: 'Chief',
      PLAN_PREMIUM_PRICE: '7',
      PLAN_CURRENCY: 'USD',
      QUOTA_FREE_GAMES_PER_MONTH: 1,
      QUOTA_PREMIUM_GAMES_PER_MONTH: 9,
    });
    expect(views).toEqual([
      {
        plan: 'FREE',
        name: 'Intern',
        gamesPerMonth: 1,
        price: '0.00',
        currency: 'USD',
      },
      {
        plan: 'PREMIUM',
        name: 'Chief',
        gamesPerMonth: 9,
        price: '7.00',
        currency: 'USD',
      },
    ]);
  });
});

describe('toPremiumQuote', () => {
  it('OPS-006, API-006: 100 % off, total "0.00", money as strings', () => {
    expect(toPremiumQuote(constants)).toEqual({
      plan: 'PREMIUM',
      price: '4.99',
      discountPercent: 100,
      total: '0.00',
      currency: 'EUR',
    });
  });
});

describe('isValidDiscountCode', () => {
  const codes = ['SCHOOL2026', 'demo'];

  it('OPS-006: compared after trimming, ignoring case', () => {
    expect(isValidDiscountCode('SCHOOL2026', codes)).toBe(true);
    expect(isValidDiscountCode('  school2026 ', codes)).toBe(true);
    expect(isValidDiscountCode('DEMO', codes)).toBe(true);
  });

  it('OPS-006: an empty or unknown code is not valid', () => {
    expect(isValidDiscountCode('', codes)).toBe(false);
    expect(isValidDiscountCode('   ', codes)).toBe(false);
    expect(isValidDiscountCode('SCHOOL', codes)).toBe(false);
    expect(isValidDiscountCode('SCHOOL2026X', codes)).toBe(false);
  });

  it('OPS-006: with no configured code, nothing works', () => {
    expect(isValidDiscountCode('', [])).toBe(false);
    expect(isValidDiscountCode('SCHOOL2026', [])).toBe(false);
  });
});
