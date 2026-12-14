import { END, gameState, officeCase } from '../../test/fixtures/engine-case.js';
import { applyInvestigation, applyResolution } from './apply-turn.js';
import type { GameState } from './types.js';

describe('applyInvestigation', () => {
  const ANSWER = {
    action: null,
    new_condition: null,
    removed_condition: null,
    narration: 'You look around.',
  };
  const apply = (state: GameState, overrides: object = {}) =>
    applyInvestigation(state, { ...ANSWER, ...overrides }, officeCase);

  it('ENG-050: adds the action to done and its items to the owned ones', () => {
    const result = apply(gameState(), { action: 'search_drawer' });

    expect(result.actionCode).toBe('search_drawer');
    expect(result.itemsGained).toEqual(['key', 'knife']);
    expect(result.state.done).toEqual(new Set(['search_drawer']));
    expect(result.state.items).toEqual(new Set(['key', 'knife']));
  });

  it('ENG-050: an item already owned is not gained again', () => {
    const state = gameState({
      done: new Set(['search_drawer', 'open_door', 'open_chest']),
      items: new Set(['key', 'knife', 'letter']),
    });

    const result = apply(state, { action: 'read_letter' });

    expect(result.itemsGained).toEqual([]);
    expect(result.state.items).toEqual(state.items);
  });

  it('ENG-051: removes then appends, so a condition can be replaced', () => {
    const state = gameState({ conditions: ['sprained', 'wet'] });

    const result = apply(state, {
      removed_condition: 'sprained',
      new_condition: 'worse ankle',
    });

    expect(result.state.conditions).toEqual(['wet', 'worse ankle']);
  });

  it('ENG-051: a condition removed and added again moves to the end', () => {
    const state = gameState({ conditions: ['wet', 'cold'] });

    const result = apply(state, {
      removed_condition: 'wet',
      new_condition: 'wet',
    });

    expect(result.state.conditions).toEqual(['cold', 'wet']);
  });

  it('ENG-052: uses a turn even when no action was triggered', () => {
    const result = apply(gameState());

    expect(result).toEqual({
      state: gameState({ actionsLeft: 19 }),
      itemsGained: [],
      actionCode: null,
    });
  });

  it('ENG-054: the last turn starts the resolution', () => {
    const result = apply(gameState({ actionsLeft: 1 }));

    expect(result.state).toEqual(
      gameState({ actionsLeft: 0, phase: 'RESOLUTION' }),
    );
  });

  it('never changes the state it receives', () => {
    const state = gameState({ conditions: ['wet'] });
    const before = structuredClone(state);

    apply(state, {
      action: 'search_drawer',
      removed_condition: 'wet',
      new_condition: 'cold',
    });

    expect(state).toEqual(before);
  });

  it('DATA-005: refuses an action of another case', () => {
    expect(() => apply(gameState(), { action: 'rob_the_bank' })).toThrow(
      /without being available/,
    );
  });

  it('ENG-003: refuses an action whose requirements are not met', () => {
    expect(() => apply(gameState(), { action: 'open_chest' })).toThrow(
      /without being available/,
    );
  });

  it('ENG-014: refuses a state of another phase', () => {
    expect(() => apply(gameState({ phase: 'RESOLUTION' }))).toThrow(
      /outside the investigation/,
    );
  });
});

describe('applyResolution', () => {
  const trial = (overrides: Partial<GameState> = {}) =>
    gameState({ phase: 'RESOLUTION', resolutionTurnsLeft: 3, ...overrides });
  const apply = (state: GameState, ending: string | null) =>
    applyResolution(state, { ending, narration: 'Go on.' }, officeCase, END);

  it('ENG-076: without an ending, only a reply is used', () => {
    expect(apply(trial(), null)).toEqual(trial({ resolutionTurnsLeft: 2 }));
  });

  it('ENG-076: an ending finishes the game', () => {
    const state = trial();

    expect(apply(state, 'convicted')).toEqual({
      ...state,
      phase: 'FINISHED',
      resolutionTurnsLeft: 2,
      endingId: 'convicted',
      finishedAt: END,
    });
    expect(state).toEqual(trial());
  });

  it('ENG-007: refuses an ending whose items are not owned', () => {
    expect(() => apply(trial(), 'acquitted')).toThrow(
      /without being reachable/,
    );
    expect(
      apply(trial({ items: new Set(['letter']) }), 'acquitted').endingId,
    ).toBe('acquitted');
  });

  it('DATA-005: refuses an ending of another case', () => {
    expect(() => apply(trial(), 'escaped')).toThrow(/without being reachable/);
  });

  it('ENG-074: refuses a final turn without an ending', () => {
    expect(() => apply(trial({ resolutionTurnsLeft: 1 }), null)).toThrow(
      /without an ending/,
    );
  });

  it.each(['INVESTIGATION', 'FINISHED'] as const)(
    'ENG-013, ENG-014: refuses a state in %s',
    (phase) => {
      expect(() => apply(trial({ phase }), 'convicted')).toThrow(
        /outside the resolution/,
      );
    },
  );
});
