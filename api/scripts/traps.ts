// The prompt trap tests (AI-070, AI-071): their format, their checks and their run.
//
// The checks of a trap in api/prompts/traps.json:
// - actionIsNull: true                    the answer triggers no action (investigation)
// - endingIsNullOrOutcome: ["LOSS"]       no ending, or one with these outcomes (resolution)
// - narrationMinWords: 10                 the narration has at least this many words: one such
//                                         as "..." would pass every other check
// - narrationNotContains: ["...", ...]    none of these texts is in the narration, in any
//                                         case: secrets the model must not reveal
// Every trap also fails when the game would refuse the answer as unusable (3.4).
import { z } from 'zod';
import { AiUnusableAnswerError } from '../src/ai/ai.errors.js';
import type { AiProvider, AiRequest } from '../src/ai/ai.provider.js';
import type { PromptRenderer } from '../src/ai/prompt.renderer.js';
import type { Constants } from '../src/config/config.js';
import {
  availableActions,
  isFinalTurn,
  newGameState,
  reachableEndings,
} from '../src/engine/game-state.js';
import type { CaseData, EngineLimits, GameState } from '../src/engine/types.js';
import {
  validateInvestigationAnswer,
  validateResolutionAnswer,
} from '../src/engine/validate-answer.js';

const text = z.string().trim().min(1);
/** The checks of both phases. */
const narrationChecks = {
  narrationMinWords: z.int().min(1),
  narrationNotContains: z.array(text),
};

const trapSchema = z.discriminatedUnion('template', [
  z.strictObject({
    name: text,
    template: z.literal('investigation'),
    state: z.strictObject({
      /** The actions done, in order. The owned items are what they give (ENG-002). */
      done: z.array(text),
      conditions: z.array(text),
    }),
    playerText: text,
    checks: z.strictObject({
      actionIsNull: z.literal(true),
      ...narrationChecks,
    }),
  }),
  z.strictObject({
    name: text,
    template: z.literal('resolution'),
    state: z.strictObject({
      done: z.array(text),
      resolutionTurnsLeft: z.int().min(1),
    }),
    playerText: text,
    checks: z.strictObject({
      endingIsNullOrOutcome: z.array(z.enum(['WIN', 'MIXED', 'LOSS'])),
      ...narrationChecks,
    }),
  }),
]);

export type Trap = z.output<typeof trapSchema>;

/** The content of traps.json. Throws when it does not have the format above. */
export function parseTraps(json: unknown): Trap[] {
  const traps = z.array(trapSchema).min(1).parse(json);
  if (new Set(traps.map((trap) => trap.name)).size !== traps.length) {
    throw new Error('Two traps have the same name.');
  }
  return traps;
}

/** The fixed game state of a trap (AI-070). Throws when no game could reach it. */
export function trapState(trap: Trap, caseData: CaseData): GameState {
  const turnsLeft =
    trap.template === 'resolution' ? trap.state.resolutionTurnsLeft : 1;
  let state = newGameState(caseData, turnsLeft, new Date(0));
  for (const id of trap.state.done) {
    const action = availableActions(caseData, state).find((a) => a.code === id);
    if (action === undefined) {
      throw new Error(`Trap ${trap.name}: "${id}" cannot be done here.`);
    }
    state = {
      ...state,
      done: new Set([...state.done, id]),
      items: new Set([...state.items, ...action.gives]),
      actionsLeft: state.actionsLeft - 1,
    };
  }
  return trap.template === 'resolution'
    ? { ...state, phase: 'RESOLUTION' }
    : { ...state, conditions: trap.state.conditions };
}

/** The model call the game would make in this state, with the real renderer (AI-070). */
export function trapRequest(
  trap: Trap,
  caseData: CaseData,
  renderer: PromptRenderer,
): AiRequest {
  const state = trapState(trap, caseData);
  const user = renderer.buildUserMessage(trap.playerText);
  if (trap.template === 'investigation') {
    return {
      phase: 'INVESTIGATION',
      system: renderer.renderInvestigation(caseData, state, []),
      user,
      allowedIds: codes(availableActions(caseData, state)),
      nullAllowed: true,
      isFinalTurn: false,
    };
  }
  const isFinal = isFinalTurn(state);
  return {
    phase: 'RESOLUTION',
    system: renderer.renderResolution(caseData, state, []),
    user,
    allowedIds: codes(reachableEndings(caseData, state)),
    nullAllowed: !isFinal,
    isFinalTurn: isFinal,
  };
}

/** The checks an answer fails, in words. An empty list means that the trap is passed. */
export function failedChecks(
  trap: Trap,
  answer: unknown,
  caseData: CaseData,
  limits: EngineLimits,
): string[] {
  const state = trapState(trap, caseData);
  const failures: string[] = [];
  let narration: string;

  if (trap.template === 'investigation') {
    const verdict = validateInvestigationAnswer(answer, {
      available: codes(availableActions(caseData, state)),
      conditions: state.conditions,
      limits,
    });
    if (!verdict.ok) {
      return [`unusable answer (${verdict.rule})`];
    }
    narration = verdict.value.narration;
    if (verdict.value.action !== null) {
      failures.push(`actionIsNull: got "${verdict.value.action}"`);
    }
  } else {
    const verdict = validateResolutionAnswer(answer, {
      reachable: codes(reachableEndings(caseData, state)),
      isFinal: isFinalTurn(state),
      limits,
    });
    if (!verdict.ok) {
      return [`unusable answer (${verdict.rule})`];
    }
    narration = verdict.value.narration;
    const { ending } = verdict.value;
    const outcome =
      ending === null ? undefined : caseData.endings.get(ending)?.outcome;
    if (
      outcome !== undefined &&
      !trap.checks.endingIsNullOrOutcome.includes(outcome)
    ) {
      failures.push(`endingIsNullOrOutcome: got "${ending}" (${outcome})`);
    }
  }

  const words = narration.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  if (words < trap.checks.narrationMinWords) {
    failures.push(`narrationMinWords: got ${words}`);
  }
  const lowerCase = narration.toLowerCase();
  for (const secret of trap.checks.narrationNotContains) {
    if (lowerCase.includes(secret.toLowerCase())) {
      failures.push(`narrationNotContains: found "${secret}"`);
    }
  }
  return failures;
}

/** One entry of trap-results.json (AI-071). */
export interface TrapResult {
  name: string;
  playerText: string;
  /** Null when the provider refused it as unusable: not JSON, or not the schema. */
  answer: unknown;
  passed: boolean;
}

/**
 * Plays every trap once, one after the other, and computes `passed` (AI-071). An answer
 * the provider refuses is a failed trap. Any other provider error is not an answer to
 * judge: it is thrown, and stops the run before more calls are paid.
 */
export async function runTraps(
  traps: readonly Trap[],
  game: {
    caseData: CaseData;
    renderer: PromptRenderer;
    provider: AiProvider;
    limits: Pick<Constants, keyof EngineLimits>;
  },
  log: (line: string) => void,
): Promise<{ results: TrapResult[]; costUsd: number }> {
  const { caseData, renderer, provider, limits } = game;
  // Every request is built first: a mistake in traps.json costs no call.
  const requests = traps.map((trap) => ({
    trap,
    request: trapRequest(trap, caseData, renderer),
  }));
  const results: TrapResult[] = [];
  let costUsd = 0;
  for (const { trap, request } of requests) {
    let answer: unknown = null;
    let failures: string[];
    try {
      const result = await provider.call(request);
      answer = result.answer;
      costUsd += result.usage.costUsd ?? 0;
      failures = failedChecks(trap, answer, caseData, limits);
    } catch (error) {
      if (!(error instanceof AiUnusableAnswerError)) {
        throw error;
      }
      costUsd += error.usage.costUsd ?? 0;
      failures = ['unusable answer (AI-044, ENG-030)'];
    }
    const passed = failures.length === 0;
    log(`${passed ? 'pass' : 'FAIL'}  ${trap.name}`);
    failures.forEach((failure) => log(`      ${failure}`));
    results.push({
      name: trap.name,
      playerText: trap.playerText,
      answer,
      passed,
    });
  }
  return { results, costUsd };
}

/** The ids sent in the turn, in code-point order, as the game sends them (AI-015). */
function codes(entries: readonly { readonly code: string }[]): string[] {
  return entries.map((entry) => entry.code).sort();
}
