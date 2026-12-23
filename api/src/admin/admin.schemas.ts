import { z } from 'zod';
import { UUID } from './user-id.pipe.js';

/** API-030: `PATCH /api/users/:userId` changes the plan only. */
export const changePlanSchema = z.strictObject({
  plan: z.enum(['FREE', 'PREMIUM']),
});
export type ChangePlanBody = z.output<typeof changePlanSchema>;

/**
 * API-031, AI-063: one of the four failure kinds, or null to switch it off. The
 * key is required, so an empty body is not read as "off".
 */
export const simulatedFailureSchema = z.strictObject({
  kind: z
    .enum(['TIMEOUT', 'UNAVAILABLE', 'CREDIT_EXHAUSTED', 'UNUSABLE'])
    .nullable(),
});
export type SimulatedFailureBody = z.output<typeof simulatedFailureSchema>;

/** API-006: a day alone, `YYYY-MM-DD`, that exists in the calendar (no 30 February). */
const day = z.string().refine(isDay, 'Must be a date, as YYYY-MM-DD.');

function isDay(value: string): boolean {
  // The calendar has no year 0, and PostgreSQL refuses it.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    return false;
  }
  const time = Date.parse(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}

/** OPS-020: `GET /api/admin/costs?from&to`; the range itself is checked by `costRange`. */
export const costsQuerySchema = z.strictObject({
  from: day.optional(),
  to: day.optional(),
});
export type CostsQuery = z.output<typeof costsQuerySchema>;

/** OPS-013: `limit` 1 to 100, default 50; `cursor` is a call id, a UUID. */
export const callsQuerySchema = z.strictObject({
  limit: z
    .string()
    .regex(/^([1-9]\d?|100)$/, 'Must be a whole number from 1 to 100.')
    .transform(Number)
    .default(50),
  cursor: z
    .string()
    .regex(UUID, 'Must be the id of a call.')
    .toLowerCase()
    .optional(),
});
export type CallsQuery = z.output<typeof callsQuerySchema>;
