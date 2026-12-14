import { codePointLength } from '../common/text.js';
import {
  investigationAnswerSchema,
  resolutionAnswerSchema,
  type InvestigationAnswer,
  type ResolutionAnswer,
} from './answer.schemas.js';
import type { EngineLimits } from './types.js';

/** The rules that make an answer of the model unusable (3.4). */
export type AnswerRule =
  | 'ENG-030'
  | 'ENG-031'
  | 'ENG-032'
  | 'ENG-033'
  | 'ENG-034'
  | 'ENG-035'
  | 'ENG-073'
  | 'ENG-074';

/** A refusal names the rule only, never the text of the model (AI-051). */
export type Validation<T> =
  { ok: true; value: T } | { ok: false; rule: AnswerRule };

/** ENG-030 to ENG-035. `value` holds the trimmed texts. */
export function validateInvestigationAnswer(
  answer: unknown,
  turn: {
    /** The action ids sent in this turn (ENG-031). */
    available: readonly string[];
    /** The current conditions of the game. */
    conditions: readonly string[];
    limits: EngineLimits;
  },
): Validation<InvestigationAnswer> {
  const { available, conditions, limits } = turn;
  const parsed = investigationAnswerSchema.safeParse(answer);
  if (!parsed.success) {
    return { ok: false, rule: 'ENG-030' };
  }
  const value = parsed.data;

  if (value.action !== null && !available.includes(value.action)) {
    return { ok: false, rule: 'ENG-031' };
  }
  if (
    value.removed_condition !== null &&
    !conditions.includes(value.removed_condition)
  ) {
    return { ok: false, rule: 'ENG-032' };
  }
  if (value.new_condition !== null) {
    const remaining = conditions.filter((c) => c !== value.removed_condition);
    if (
      !hasLength(value.new_condition, limits.CONDITION_MAX_LENGTH) ||
      remaining.includes(value.new_condition)
    ) {
      return { ok: false, rule: 'ENG-033' };
    }
    if (remaining.length + 1 > limits.CONDITION_MAX_COUNT) {
      return { ok: false, rule: 'ENG-034' };
    }
  }
  if (!hasLength(value.narration, limits.NARRATION_MAX)) {
    return { ok: false, rule: 'ENG-035' };
  }
  return { ok: true, value };
}

/** ENG-073 and ENG-074. `value` holds the trimmed narration. */
export function validateResolutionAnswer(
  answer: unknown,
  turn: {
    /** The ending ids sent in this turn (ENG-071). */
    reachable: readonly string[];
    /** ENG-072. */
    isFinal: boolean;
    limits: EngineLimits;
  },
): Validation<ResolutionAnswer> {
  const { reachable, isFinal, limits } = turn;
  const parsed = resolutionAnswerSchema.safeParse(answer);
  if (!parsed.success) {
    return { ok: false, rule: 'ENG-073' };
  }
  const value = parsed.data;

  if (value.ending !== null && !reachable.includes(value.ending)) {
    return { ok: false, rule: 'ENG-073' };
  }
  if (value.ending === null && isFinal) {
    return { ok: false, rule: 'ENG-074' };
  }
  if (!hasLength(value.narration, limits.NARRATION_MAX)) {
    return { ok: false, rule: 'ENG-035' };
  }
  return { ok: true, value };
}

/** 1 to `max` characters, for a text already trimmed. */
function hasLength(text: string, max: number): boolean {
  return text !== '' && codePointLength(text) <= max;
}
