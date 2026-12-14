import {
  END,
  gameState,
  officeCase,
  START,
} from '../../test/fixtures/engine-case.js';
import {
  availableActions,
  doneActions,
  isFinalTurn,
  newGameState,
  reachableEndings,
} from './game-state.js';

const codes = (entries: { code: string }[]) => entries.map((e) => e.code);

describe('game state', () => {
  it('ENG-010: a new game starts in the investigation, with nothing done', () => {
    expect(newGameState(officeCase, 7, START)).toEqual({
      phase: 'INVESTIGATION',
      done: new Set(),
      items: new Set(),
      conditions: [],
      actionsLeft: 20,
      resolutionTurnsLeft: 7,
      endingId: null,
      unusableAnswers: 0,
      startedAt: START,
      finishedAt: null,
    });
  });

  it('ENG-024: at the start, only actions that require nothing are available', () => {
    expect(codes(availableActions(officeCase, gameState()))).toEqual([
      'search_drawer',
      'open_door',
    ]);
  });

  it('ENG-024: a done action leaves the set, and opens those that require it', () => {
    const state = gameState({ done: new Set(['open_door']) });

    expect(codes(availableActions(officeCase, state))).toEqual([
      'search_drawer',
      'open_chest',
    ]);
  });

  it('ENG-024: requires_items needs the item to be owned', () => {
    const done = new Set(['open_door', 'open_chest']);

    expect(codes(availableActions(officeCase, gameState({ done })))).toEqual([
      'search_drawer',
    ]);
    expect(
      codes(
        availableActions(
          officeCase,
          gameState({ done, items: new Set(['letter']) }),
        ),
      ),
    ).toEqual(['search_drawer', 'read_letter']);
  });

  it('ENG-025: done actions are given apart from the available ones', () => {
    const state = gameState({ done: new Set(['open_door']) });

    expect(codes(doneActions(officeCase, state))).toEqual(['open_door']);
  });

  it('ENG-026: the available set is empty once everything is done', () => {
    const state = gameState({
      done: new Set(officeCase.actions.keys()),
      items: new Set(officeCase.items.keys()),
    });

    expect(availableActions(officeCase, state)).toEqual([]);
  });

  it('ENG-071: an ending that requires nothing is always reachable', () => {
    expect(codes(reachableEndings(officeCase, gameState()))).toEqual([
      'convicted',
    ]);
  });

  it('ENG-071: owning the required items makes an ending reachable', () => {
    const state = gameState({ items: new Set(['key', 'letter']) });

    expect(codes(reachableEndings(officeCase, state))).toEqual([
      'acquitted',
      'convicted',
    ]);
  });

  it('ENG-072: the turn is final on the last resolution reply only', () => {
    const last = { resolutionTurnsLeft: 1 };

    expect(isFinalTurn(gameState({ ...last, phase: 'RESOLUTION' }))).toBe(true);
    expect(
      isFinalTurn(gameState({ phase: 'RESOLUTION', resolutionTurnsLeft: 2 })),
    ).toBe(false);
    expect(isFinalTurn(gameState(last))).toBe(false);
    expect(
      isFinalTurn(
        gameState({
          ...last,
          phase: 'FINISHED',
          endingId: 'convicted',
          finishedAt: END,
        }),
      ),
    ).toBe(false);
  });
});
