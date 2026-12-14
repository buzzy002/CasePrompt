import type {
  InvestigationAnswer,
  ResolutionAnswer,
} from './answer.schemas.js';
import {
  availableActions,
  isFinalTurn,
  reachableEndings,
} from './game-state.js';
import type { CaseData, GameState } from './types.js';

// Both functions take an answer already accepted by validate-answer.ts and return a new
// state. They throw when it was not: that is a bug of the caller, and saving the result
// would break the game (DATA-005, ENG-003, ENG-007).

export interface InvestigationEffects {
  state: GameState;
  /** ENG-050: only the items the player did not own yet. */
  itemsGained: string[];
  actionCode: string | null;
}

/** ENG-050 to ENG-052, ENG-054. Storing the Turn (ENG-053, ENG-055) is the caller's job. */
export function applyInvestigation(
  state: GameState,
  value: InvestigationAnswer,
  caseData: CaseData,
): InvestigationEffects {
  if (state.phase !== 'INVESTIGATION') {
    throw new Error('Investigation turn applied outside the investigation.');
  }
  const done = new Set(state.done);
  const items = new Set(state.items);
  let itemsGained: string[] = [];

  if (value.action !== null) {
    const action = availableActions(caseData, state).find(
      (a) => a.code === value.action,
    );
    if (action === undefined) {
      throw new Error('Action applied without being available.');
    }
    itemsGained = action.gives.filter((id) => !state.items.has(id));
    done.add(action.code);
    itemsGained.forEach((id) => items.add(id));
  }

  // ENG-051: removal first, so a condition can be replaced in one turn.
  const conditions = state.conditions.filter(
    (c) => c !== value.removed_condition,
  );
  if (value.new_condition !== null) {
    conditions.push(value.new_condition);
  }

  const actionsLeft = state.actionsLeft - 1;
  return {
    state: {
      ...state,
      phase: actionsLeft === 0 ? 'RESOLUTION' : 'INVESTIGATION',
      done,
      items,
      conditions,
      actionsLeft,
    },
    itemsGained,
    actionCode: value.action,
  };
}

/** ENG-076. `now` becomes `finishedAt` when the answer holds an ending. */
export function applyResolution(
  state: GameState,
  value: ResolutionAnswer,
  caseData: CaseData,
  now: Date,
): GameState {
  if (state.phase !== 'RESOLUTION') {
    throw new Error('Resolution turn applied outside the resolution.');
  }
  const resolutionTurnsLeft = state.resolutionTurnsLeft - 1;
  if (value.ending === null) {
    if (isFinalTurn(state)) {
      throw new Error('Final turn applied without an ending.'); // ENG-074
    }
    return { ...state, resolutionTurnsLeft };
  }
  const isReachable = reachableEndings(caseData, state).some(
    (ending) => ending.code === value.ending,
  );
  if (!isReachable) {
    throw new Error('Ending applied without being reachable.');
  }
  return {
    ...state,
    phase: 'FINISHED',
    resolutionTurnsLeft,
    endingId: value.ending,
    finishedAt: now,
  };
}
