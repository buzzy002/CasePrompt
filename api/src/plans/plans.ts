// API-004: the explicit mappings to the PlanView and CheckoutQuote shapes of 5.3.
// Every value comes from the config module (section 0.1), never hard-coded.
import { ZERO_PRICE, toPrice } from '../common/money.js';
import type { Constants } from '../config/config.js';
import type { Plan } from '../generated/prisma/enums.js';

/** `PlanView` of 5.3. */
export interface PlanView {
  plan: Plan;
  name: string;
  gamesPerMonth: number;
  price: string;
  currency: string;
}

/** `CheckoutQuote` of 5.3. */
export interface CheckoutQuote {
  plan: Plan;
  price: string;
  discountPercent: number;
  total: string;
  currency: string;
}

export type PlanConstants = Pick<
  Constants,
  | 'PLAN_FREE_NAME'
  | 'PLAN_PREMIUM_NAME'
  | 'PLAN_PREMIUM_PRICE'
  | 'PLAN_CURRENCY'
  | 'QUOTA_FREE_GAMES_PER_MONTH'
  | 'QUOTA_PREMIUM_GAMES_PER_MONTH'
>;

/**
 * API-025, API-055: the two plans, FREE then PREMIUM. Names, limits (OPS-002) and
 * the price come from section 0.1; the price of FREE is always 0.00. Prices have
 * 2 decimals (API-006).
 */
export function toPlanViews(constants: PlanConstants): PlanView[] {
  return [
    {
      plan: 'FREE',
      name: constants.PLAN_FREE_NAME,
      gamesPerMonth: constants.QUOTA_FREE_GAMES_PER_MONTH,
      price: ZERO_PRICE,
      currency: constants.PLAN_CURRENCY,
    },
    {
      plan: 'PREMIUM',
      name: constants.PLAN_PREMIUM_NAME,
      gamesPerMonth: constants.QUOTA_PREMIUM_GAMES_PER_MONTH,
      price: toPrice(constants.PLAN_PREMIUM_PRICE),
      currency: constants.PLAN_CURRENCY,
    },
  ];
}

/**
 * The discount every valid code gives (OPS-006): 100 %, because without a
 * payment provider any other total could not be paid. A rule of the spec, not a
 * tunable constant.
 */
export const DISCOUNT_PERCENT = 100;

/** API-026, OPS-006: the quote of PREMIUM with a valid code: the total is 0.00. */
export function toPremiumQuote(
  constants: Pick<PlanConstants, 'PLAN_PREMIUM_PRICE' | 'PLAN_CURRENCY'>,
): CheckoutQuote {
  return {
    plan: 'PREMIUM',
    price: toPrice(constants.PLAN_PREMIUM_PRICE),
    discountPercent: DISCOUNT_PERCENT,
    total: ZERO_PRICE,
    currency: constants.PLAN_CURRENCY,
  };
}

/**
 * OPS-006: a code is valid when, trimmed and ignoring case, it equals one of the
 * configured codes (already split, trimmed and without empty entries by the
 * config module). An empty code is never valid.
 */
export function isValidDiscountCode(
  code: string,
  validCodes: readonly string[],
): boolean {
  const wanted = code.trim().toLowerCase();
  if (wanted.length === 0) return false;
  return validCodes.some((valid) => valid.toLowerCase() === wanted);
}
