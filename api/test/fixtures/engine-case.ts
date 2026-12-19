import type { Constants } from '../../src/config/config.js';
import { newGameState } from '../../src/engine/game-state.js';
import type {
  ActionData,
  CaseData,
  EngineLimits,
  GameState,
} from '../../src/engine/types.js';

function action(
  code: string,
  overrides: Partial<ActionData> = {},
): [string, ActionData] {
  return [
    code,
    {
      code,
      description: `Description of ${code}.`,
      aiHint: null,
      requires: [],
      requiresItems: [],
      helpedBy: [],
      gives: [],
      result: `Result of ${code}.`,
      ...overrides,
    },
  ];
}

/**
 * The example of section 2.2, as the database gives it to the engine, with one more action
 * (`read_letter`) so that `requires_items` and an item given twice are covered too.
 * TODO(B2): build it from api/test/fixtures/test-case.json.
 */
export const officeCase: CaseData = {
  title: "Death in the CEO's office",
  side: 'DEFENCE',
  actionLimit: 20,
  intro: 'The CEO was found dead in his office. His assistant is accused.',
  truth: 'The finance director killed him and planted the knife.',
  aiGuidance: 'Never name the culprit.',
  sceneDescription: 'A large office on the top floor, at night.',
  sceneDetails: ['The window is closed.'],
  resolutionCharacter: 'Judge Moreau',
  resolutionTone: 'Dry.',
  actions: new Map([
    action('search_drawer', { gives: ['key', 'knife'] }),
    action('open_door', { helpedBy: ['key'] }),
    action('open_chest', { requires: ['open_door'], gives: ['letter'] }),
    action('read_letter', { requiresItems: ['letter'], gives: ['key'] }),
  ]),
  items: new Map([
    ['key', { code: 'key', name: 'Brass key', evidence: false, meaning: null }],
    [
      'knife',
      { code: 'knife', name: 'Knife', evidence: true, meaning: 'Planted.' },
    ],
    [
      'letter',
      { code: 'letter', name: 'Letter', evidence: true, meaning: 'Motive.' },
    ],
  ]),
  endings: new Map([
    [
      'acquitted',
      {
        code: 'acquitted',
        outcome: 'WIN',
        requiresItems: ['letter'],
        aiHint: 'If the player shows the motive.',
        text: 'Acquitted.',
      },
    ],
    [
      'doubt',
      {
        code: 'doubt',
        outcome: 'MIXED',
        requiresItems: ['knife'],
        aiHint: 'If the player shows the knife was planted.',
        text: 'Doubt remains.',
      },
    ],
    [
      'convicted',
      {
        code: 'convicted',
        outcome: 'LOSS',
        requiresItems: [],
        aiHint: 'If the player has no convincing argument.',
        text: 'Convicted.',
      },
    ],
  ]),
};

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
