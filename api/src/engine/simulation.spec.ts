import {
  END,
  gameState,
  officeCase,
  testLimits,
} from '../../test/fixtures/engine-case.js';
import { applyInvestigation, applyResolution } from './apply-turn.js';
import {
  availableActions,
  isFinalTurn,
  reachableEndings,
} from './game-state.js';
import { checkInvariants } from './invariants.js';
import type { GameState } from './types.js';
import {
  validateInvestigationAnswer,
  validateResolutionAnswer,
} from './validate-answer.js';

/** Pseudo-random numbers in [0, 1[, always the same for a seed: a failure can be replayed. */
function randomFrom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What happened during a simulation, to check that it tried everything. */
interface Seen {
  valid: number;
  refusals: Set<string>;
  endings: Set<string>;
}

const codes = (entries: { code: string }[]) => entries.map((e) => e.code);

/** Plays random answers, valid or not, starting a new game whenever one finishes. */
function simulate(seed: number, answers: number, seen: Seen) {
  const random = randomFrom(seed);
  const pick = <T>(values: readonly T[]): T =>
    values[Math.floor(random() * values.length)] as T;

  // Mostly valid values, so that games move on, and every kind of invalid one.
  const narration = () =>
    random() < 0.9
      ? pick(['You wait.', 'A noise.', ' Rain. '])
      : pick(['', ' ', 'x'.repeat(61)]);
  const conditions = [
    'wet',
    'cold',
    'tired',
    'lost',
    ' wet ',
    ' ',
    'much too long',
  ];
  const ids = (valid: string[], all: Iterable<string>) =>
    random() < 0.8 ? pick([null, ...valid]) : pick(['unknown', ...all]);

  /** The state after one answer, or the same state when the answer is unusable. */
  const play = (state: GameState): GameState => {
    if (state.phase === 'INVESTIGATION') {
      const available = codes(availableActions(officeCase, state));
      const answer = {
        action: ids(available, officeCase.actions.keys()),
        new_condition: random() < 0.5 ? null : pick(conditions),
        removed_condition:
          random() < 0.8 ? pick([null, ...state.conditions]) : pick(conditions),
        narration: narration(),
        ...(random() < 0.05 && { items: ['letter'] }),
      };
      const result = validateInvestigationAnswer(answer, {
        available,
        conditions: state.conditions,
        limits: testLimits,
      });
      if (!result.ok) {
        seen.refusals.add(result.rule);
        return state;
      }
      return applyInvestigation(state, result.value, officeCase).state;
    }
    const reachable = codes(reachableEndings(officeCase, state));
    const answer = {
      ending: random() < 0.5 ? null : ids(reachable, officeCase.endings.keys()),
      narration: narration(),
    };
    const result = validateResolutionAnswer(answer, {
      reachable,
      isFinal: isFinalTurn(state),
      limits: testLimits,
    });
    if (!result.ok) {
      seen.refusals.add(result.rule);
      return state;
    }
    return applyResolution(state, result.value, officeCase, END);
  };

  let state = gameState();
  for (let i = 0; i < answers; i++) {
    const before = structuredClone(state);
    const next = play(state);

    expect(checkInvariants(next, officeCase, testLimits)).toEqual([]);
    expect(state).toEqual(before);
    if (next !== state) {
      seen.valid++;
      // ENG-005: exactly one turn is used, of the phase the answer was for.
      const isInvestigation = state.phase === 'INVESTIGATION';
      expect([next.actionsLeft, next.resolutionTurnsLeft]).toEqual([
        state.actionsLeft - (isInvestigation ? 1 : 0),
        state.resolutionTurnsLeft - (isInvestigation ? 0 : 1),
      ]);
    }

    if (next.endingId !== null) {
      seen.endings.add(next.endingId);
    }
    state = next.phase === 'FINISHED' ? gameState() : next;
  }
}

describe('simulated games', () => {
  it('ENG-001 to ENG-007: hold after each of 200 random answers, for 20 seeds', () => {
    const seen: Seen = { valid: 0, refusals: new Set(), endings: new Set() };

    for (let seed = 1; seed <= 20; seed++) {
      simulate(seed, 200, seen);
    }

    // Otherwise the simulation would prove nothing.
    expect(seen.valid).toBeGreaterThan(1500);
    expect([...seen.refusals].toSorted()).toEqual([
      'ENG-030',
      'ENG-031',
      'ENG-032',
      'ENG-033',
      'ENG-034',
      'ENG-035',
      'ENG-073',
      'ENG-074',
    ]);
    expect(seen.endings).toEqual(new Set(officeCase.endings.keys()));
  });
});
