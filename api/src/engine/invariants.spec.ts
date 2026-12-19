import {
  END,
  gameState,
  officeCase,
  testLimits,
} from '../../test/fixtures/engine-case.js';
import { checkInvariants } from './invariants.js';
import type { GameState } from './types.js';

describe('checkInvariants', () => {
  const check = (overrides: Partial<GameState>) =>
    checkInvariants(gameState(overrides), officeCase, testLimits);

  it('accepts a new game and a finished one', () => {
    expect(check({})).toEqual([]);
    expect(
      check({
        phase: 'FINISHED',
        done: new Set(['open_door', 'open_chest', 'read_letter']),
        items: new Set(['letter', 'key']),
        conditions: ['wet', 'cold'],
        endingId: 'acquitted',
        finishedAt: END,
      }),
    ).toEqual([]);
  });

  it.each<[string, Partial<GameState>]>([
    ['ENG-001: action rob_the_bank', { done: new Set(['rob_the_bank']) }],
    ['ENG-002: item key was given by no', { items: new Set(['key']) }],
    [
      'ENG-002: item knife was given but',
      { done: new Set(['search_drawer']), items: new Set(['key']) },
    ],
    [
      // Both are done, but in the wrong order.
      'ENG-003: action open_chest',
      {
        done: new Set(['open_chest', 'open_door']),
        items: new Set(['letter']),
      },
    ],
    ['ENG-004: duplicate', { conditions: ['wet', ' wet'] }],
    ['ENG-004: too many', { conditions: ['a', 'b', 'c', 'd'] }],
    ['ENG-004: condition of 0', { conditions: [' '] }],
    ['ENG-004: condition of 13', { conditions: ['🔑'.repeat(13)] }],
    ['ENG-005: actionsLeft', { actionsLeft: -1 }],
    ['ENG-005: resolutionTurnsLeft', { resolutionTurnsLeft: -1 }],
    ['ENG-006: endingId', { phase: 'FINISHED', finishedAt: END }],
    ['ENG-006: endingId', { endingId: 'convicted' }],
    ['ENG-006: finishedAt', { phase: 'FINISHED', endingId: 'convicted' }],
    ['ENG-006: finishedAt', { finishedAt: END }],
    [
      'ENG-007: ending acquitted',
      { phase: 'FINISHED', endingId: 'acquitted', finishedAt: END },
    ],
    [
      'DATA-005: ending escaped',
      { phase: 'FINISHED', endingId: 'escaped', finishedAt: END },
    ],
  ])('finds %s', (expected, overrides) => {
    expect(check(overrides)).toEqual([expect.stringContaining(expected)]);
  });

  it('DATA-005: finds an item of another case', () => {
    expect(check({ items: new Set(['gun']) })).toContain(
      'DATA-005: item gun is not in the case',
    );
  });
});
