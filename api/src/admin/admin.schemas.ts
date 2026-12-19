import { z } from 'zod';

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
