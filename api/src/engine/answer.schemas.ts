import { z } from 'zod';
import type { AiPhase } from '../ai/ai.provider.js';

// The fixed shape of an answer. The rules that depend on the game (ids of the turn,
// lengths, conditions) are checked in validate-answer.ts, so each failure names its rule.
// Texts are trimmed here, before anything measures or compares them (section 0).

/** AI-042. */
export const investigationAnswerSchema = z.strictObject({
  action: z.string().nullable(),
  new_condition: z.string().trim().nullable(),
  removed_condition: z.string().trim().nullable(),
  narration: z.string().trim(),
});

/** AI-043. */
export const resolutionAnswerSchema = z.strictObject({
  ending: z.string().nullable(),
  narration: z.string().trim(),
});

export type InvestigationAnswer = z.output<typeof investigationAnswerSchema>;
export type ResolutionAnswer = z.output<typeof resolutionAnswerSchema>;

/**
 * AI-041: the JSON Schema sent to the model this turn, where `action` or `ending` can only
 * be one of the ids sent in the turn, or null when allowed.
 */
export function buildJsonSchema(
  phase: AiPhase,
  allowedIds: readonly string[],
  nullAllowed: boolean,
) {
  const id = idSchema(allowedIds, nullAllowed);
  return z.toJSONSchema(
    phase === 'INVESTIGATION'
      ? investigationAnswerSchema.extend({ action: id })
      : resolutionAnswerSchema.extend({ ending: id }),
  );
}

function idSchema(allowedIds: readonly string[], nullAllowed: boolean) {
  if (allowedIds.length === 0) {
    if (!nullAllowed) {
      // Cannot happen with a valid case: an ending is always reachable (ENG-071, CASE-027).
      throw new Error('No id and no null: the model could not answer.');
    }
    return z.null(); // ENG-026
  }
  const id = z.enum(allowedIds);
  return nullAllowed ? id.nullable() : id;
}
