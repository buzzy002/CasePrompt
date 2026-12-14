import type { ActionData, CaseData, EndingData, GameState } from './types.js';

/** ENG-010: the state of a new game. */
export function newGameState(
  caseData: CaseData,
  resolutionTurnLimit: number,
  now: Date,
): GameState {
  return {
    phase: 'INVESTIGATION',
    done: new Set(),
    items: new Set(),
    conditions: [],
    actionsLeft: caseData.actionLimit,
    resolutionTurnsLeft: resolutionTurnLimit,
    endingId: null,
    unusableAnswers: 0,
    startedAt: now,
    finishedAt: null,
  };
}

/** ENG-024: the only actions the model may trigger this turn (ENG-025). */
export function availableActions(
  caseData: CaseData,
  state: GameState,
): ActionData[] {
  return [...caseData.actions.values()].filter(
    (action) =>
      !state.done.has(action.code) &&
      isSubset(action.requires, state.done) &&
      isSubset(action.requiresItems, state.items),
  );
}

/** ENG-025: sent to the model as facts of the story, no longer triggerable. */
export function doneActions(
  caseData: CaseData,
  state: GameState,
): ActionData[] {
  return [...caseData.actions.values()].filter((action) =>
    state.done.has(action.code),
  );
}

/** ENG-071: never empty, a case has an ending that requires nothing (CASE-027). */
export function reachableEndings(
  caseData: CaseData,
  state: GameState,
): EndingData[] {
  return [...caseData.endings.values()].filter((ending) =>
    isSubset(ending.requiresItems, state.items),
  );
}

/** ENG-072: the last reply of the resolution, where an ending must be chosen. */
export function isFinalTurn(state: GameState): boolean {
  return state.phase === 'RESOLUTION' && state.resolutionTurnsLeft === 1;
}

/** Whether every id of the list is in the set. */
export function isSubset(
  ids: readonly string[],
  set: ReadonlySet<string>,
): boolean {
  return ids.every((id) => set.has(id));
}
