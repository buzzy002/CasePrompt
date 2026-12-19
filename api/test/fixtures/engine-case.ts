import type { Constants } from '../../src/config/config.js';
import { newGameState } from '../../src/engine/game-state.js';
import type {
  CaseData,
  EngineLimits,
  GameState,
} from '../../src/engine/types.js';
import { caseDataFromFile } from '../factories/case-data.js';
import { testCaseFile } from '../factories/case-file.js';

/**
 * The test case (test/fixtures/test-case.json, the example of section 2.2) as engine
 * data, with its actions, items and endings in the file's order. Its `read_letter`
 * covers `requires_items` and an item given by two actions.
 */
export const officeCase: CaseData = caseDataFromFile(testCaseFile());

/** Small on purpose: not the defaults of section 0.1, so a hard-coded limit is caught. */
export const testLimits = {
  NARRATION_MAX: 60,
  CONDITION_MAX_LENGTH: 12,
  CONDITION_MAX_COUNT: 3,
} satisfies EngineLimits;

export const RESOLUTION_TURNS: Constants['RESOLUTION_TURN_LIMIT'] = 4;

export const START = new Date('2026-01-01T10:00:00Z');
export const END = new Date('2026-01-01T11:00:00Z');

/** A new game of `officeCase` (ENG-010), with overrides. */
export function gameState(overrides: Partial<GameState> = {}): GameState {
  return {
    ...newGameState(officeCase, RESOLUTION_TURNS, START),
    ...overrides,
  };
}
