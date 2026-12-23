import { z } from 'zod';
import { text } from '../common/text.js';

/**
 * Body of POST /api/checkout/discount and POST /api/checkout (5.4, API-026):
 * `plan` can only be PREMIUM, so FREE gives 400 VALIDATION_FAILED. `discountCode`
 * is a string of at most 50 characters, counted in code points after trimming
 * (section 0); an empty one passes here and gives INVALID_DISCOUNT_CODE, after
 * the ALREADY_ON_PLAN check.
 */
export const checkoutSchema = z.strictObject({
  plan: z.literal('PREMIUM'),
  discountCode: text({ max: 50 }),
});
export type CheckoutBody = z.output<typeof checkoutSchema>;
