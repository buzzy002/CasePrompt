import { codePointLength } from '../common/text.js';
import { isSubset } from './game-state.js';
import type { CaseData, EngineLimits, GameState } from './types.js';

/**
 * Checks ENG-001 to ENG-007 and DATA-005 on one state, and returns the violations, each
 * starting with its rule: none for a sound game. Two parts cannot be seen here: `done`
 * has no duplicates because it is a Set (ENG-001), and the counters only ever decrease
 * (ENG-005), which takes two states to check.
 */
export function checkInvariants(
  state: GameState,
  caseData: CaseData,
  limits: EngineLimits,
): string[] {
  return [
    ...checkDoneAndItems(state, caseData),
    ...checkConditions(state, limits),
    ...checkCounters(state),
    ...checkEnding(state, caseData),
  ];
}

function checkDoneAndItems(state: GameState, caseData: CaseData): string[] {
  const problems: string[] = [];
  // Replays the actions in order: what was done and owned when each one was applied.
  const doneBefore = new Set<string>();
  const given = new Set<string>();
  for (const id of state.done) {
    const action = caseData.actions.get(id);
    if (action === undefined) {
      problems.push(`ENG-001: action ${id} is not in the case`);
      continue;
    }
    if (
      !isSubset(action.requires, doneBefore) ||
      !isSubset(action.requiresItems, given)
    ) {
      problems.push(`ENG-003: action ${id} was done too early`);
    }
    doneBefore.add(id);
    action.gives.forEach((item) => given.add(item));
  }
  for (const id of state.items) {
    if (!caseData.items.has(id)) {
      problems.push(`DATA-005: item ${id} is not in the case`);
    }
    if (!given.has(id)) {
      problems.push(`ENG-002: item ${id} was given by no action`);
    }
  }
  for (const id of given) {
    if (!state.items.has(id)) {
      problems.push(`ENG-002: item ${id} was given but is not owned`);
    }
  }
  return problems;
}

function checkConditions(
  { conditions }: GameState,
  limits: EngineLimits,
): string[] {
  const problems: string[] = [];
  if (new Set(conditions.map((c) => c.trim())).size !== conditions.length) {
    problems.push('ENG-004: duplicate condition');
  }
  if (conditions.length > limits.CONDITION_MAX_COUNT) {
    problems.push('ENG-004: too many conditions');
  }
  for (const condition of conditions) {
    const length = codePointLength(condition.trim());
    if (length < 1 || length > limits.CONDITION_MAX_LENGTH) {
      problems.push(`ENG-004: condition of ${length} characters`);
    }
  }
  return problems;
}

function checkCounters(state: GameState): string[] {
  return (['actionsLeft', 'resolutionTurnsLeft'] as const)
    .filter((name) => state[name] < 0)
    .map((name) => `ENG-005: ${name} is negative`);
}

function checkEnding(state: GameState, caseData: CaseData): string[] {
  const problems: string[] = [];
  const isFinished = state.phase === 'FINISHED';
  if ((state.endingId !== null) !== isFinished) {
    problems.push('ENG-006: endingId does not match the phase');
  }
  if ((state.finishedAt !== null) !== isFinished) {
    problems.push('ENG-006: finishedAt does not match the phase');
  }
  if (state.endingId !== null) {
    const ending = caseData.endings.get(state.endingId);
    if (ending === undefined) {
      problems.push(`DATA-005: ending ${state.endingId} is not in the case`);
    } else if (!isSubset(ending.requiresItems, state.items)) {
      problems.push(`ENG-007: ending ${ending.code} is not reachable`);
    }
  }
  return problems;
}
