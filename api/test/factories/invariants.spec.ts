// Unit tests of checkGameInvariants (ENG-001 to ENG-007, DATA-005), on snapshots
// built in memory: no database.
import { defaultConstants } from './db.js';
import {
  checkGameInvariants,
  type GameSnapshot,
  type Ref,
} from './invariants.js';

const CASE = 'test-office';
const OTHER = 'other-case';
const limits = defaultConstants();

const ref = (code: string, caseId = CASE): Ref => ({
  id: `${caseId}/${code}`,
  code,
  caseId,
});

// The relations of the test case (test/fixtures/test-case.json).
const ACTIONS: Record<
  string,
  { requires?: string[]; requiresItems?: string[]; gives?: string[] }
> = {
  search_drawer: { gives: ['key', 'knife'] },
  open_door: {},
  open_chest: { requires: ['open_door'], gives: ['letter'] },
  show_letter: { requiresItems: ['letter'] },
};

function done(code: string, at: number, caseId = CASE) {
  const action = ACTIONS[code];
  return {
    ...ref(code, caseId),
    doneAt: new Date(at),
    requires: (action.requires ?? []).map((c) => ref(c, caseId)),
    requiresItems: (action.requiresItems ?? []).map((c) => ref(c, caseId)),
    gives: (action.gives ?? []).map((c) => ref(c, caseId)),
  };
}

/** A state the engine can reach: drawer searched, door and chest opened. */
function valid(overrides: Partial<GameSnapshot> = {}): GameSnapshot {
  return {
    id: 'game',
    caseId: CASE,
    phase: 'INVESTIGATION',
    actionsLeft: 3,
    resolutionTurnsLeft: limits.RESOLUTION_TURN_LIMIT,
    finishedAt: null,
    done: [
      done('search_drawer', 1),
      done('open_door', 2),
      done('open_chest', 3),
    ],
    items: [ref('key'), ref('knife'), ref('letter')],
    ending: null,
    conditions: [{ text: 'Sprained ankle', position: 1 }],
    turnActions: [ref('search_drawer')],
    ...overrides,
  };
}

const acquitted = { ...ref('acquitted'), requiresItems: [ref('letter')] };

function violationsOf(snapshot: GameSnapshot, previous?: GameSnapshot) {
  return checkGameInvariants(snapshot, limits, previous);
}

describe('checkGameInvariants', () => {
  it('ENG-001 to ENG-007, DATA-005: a reachable state has no violation', () => {
    expect(violationsOf(valid())).toEqual([]);
    expect(
      violationsOf(
        valid({ done: [], items: [], conditions: [], turnActions: [] }),
      ),
    ).toEqual([]);
    expect(
      violationsOf(
        valid({
          phase: 'FINISHED',
          ending: acquitted,
          finishedAt: new Date(),
        }),
      ),
    ).toEqual([]);
  });

  it('ENG-001: a done action of another case is a violation (DATA-005)', () => {
    const violations = violationsOf(
      valid({ done: [done('open_door', 1, OTHER)], items: [] }),
    );
    expect(violations).toEqual([
      expect.stringMatching(/^ENG-001, DATA-005: done action "open_door"/),
    ]);
  });

  it('ENG-001: done has no duplicates', () => {
    const violations = violationsOf(
      valid({ done: [done('open_door', 1), done('open_door', 2)], items: [] }),
    );
    expect(violations).toEqual(['ENG-001: done has duplicates']);
  });

  it('ENG-002: an owned item that no done action gives is a violation', () => {
    const violations = violationsOf(
      valid({ done: [done('search_drawer', 1)], turnActions: [] }),
    );
    expect(violations).toEqual(['ENG-002: owned but never given: "letter"']);
  });

  it('ENG-002: an item given by a done action but not owned is a violation', () => {
    const violations = violationsOf(valid({ items: [ref('key')] }));
    expect(violations).toEqual([
      'ENG-002: given but not owned: "knife", "letter"',
    ]);
  });

  it('ENG-003: an action done before one of its requires is a violation', () => {
    const violations = violationsOf(
      valid({
        done: [
          done('search_drawer', 1),
          done('open_chest', 2),
          done('open_door', 3),
        ],
      }),
    );
    expect(violations).toEqual([
      'ENG-003: "open_chest" was done before "open_door"',
    ]);
  });

  it('ENG-003: an action done before one of its requires_items was owned is a violation', () => {
    const violations = violationsOf(
      valid({
        done: [
          done('show_letter', 1),
          done('open_door', 2),
          done('open_chest', 3),
        ],
        items: [ref('letter')],
        turnActions: [],
      }),
    );
    expect(violations).toEqual([
      'ENG-003: "show_letter" was done before "letter"',
    ]);
  });

  it('ENG-003: actions done at the same moment may have been applied in any order', () => {
    const violations = violationsOf(
      valid({
        done: [
          done('open_chest', 5),
          done('search_drawer', 5),
          done('open_door', 5),
        ],
      }),
    );
    expect(violations).toEqual([]);
  });

  it('ENG-004: conditions have no duplicates, after trimming', () => {
    const violations = violationsOf(
      valid({
        conditions: [
          { text: 'Tired', position: 1 },
          { text: ' Tired ', position: 2 },
        ],
      }),
    );
    expect(violations).toEqual(['ENG-004: duplicate condition']);
    // The comparison is case-sensitive.
    expect(
      violationsOf(
        valid({
          conditions: [
            { text: 'Tired', position: 1 },
            { text: 'tired', position: 2 },
          ],
        }),
      ),
    ).toEqual([]);
  });

  it('ENG-004: at most CONDITION_MAX_COUNT conditions', () => {
    const conditions = (count: number) =>
      Array.from({ length: count }, (_, i) => ({
        text: `Condition ${i}`,
        position: i + 1,
      }));
    expect(
      violationsOf(
        valid({ conditions: conditions(limits.CONDITION_MAX_COUNT) }),
      ),
    ).toEqual([]);
    expect(
      violationsOf(
        valid({ conditions: conditions(limits.CONDITION_MAX_COUNT + 1) }),
      ),
    ).toEqual([
      `ENG-004: ${limits.CONDITION_MAX_COUNT + 1} conditions, at most ${limits.CONDITION_MAX_COUNT}`,
    ]);
  });

  it('ENG-004: each condition is 1 to CONDITION_MAX_LENGTH code points after trimming', () => {
    const max = limits.CONDITION_MAX_LENGTH;
    // Emoji are one code point but two UTF-16 units (section 0).
    const atMax = '😀'.repeat(max);
    expect(
      violationsOf(valid({ conditions: [{ text: atMax, position: 1 }] })),
    ).toEqual([]);
    expect(
      violationsOf(valid({ conditions: [{ text: `${atMax}x`, position: 1 }] })),
    ).toEqual([
      expect.stringMatching(
        new RegExp(`^ENG-004: .* is ${max + 1} characters, 1 to ${max}`),
      ),
    ]);
    expect(
      violationsOf(valid({ conditions: [{ text: '   ', position: 1 }] })),
    ).toEqual([`ENG-004: condition "" is 0 characters, 1 to ${max} allowed`]);
  });

  it('ENG-005: actionsLeft and resolutionTurnsLeft are never negative', () => {
    expect(
      violationsOf(valid({ actionsLeft: -1, resolutionTurnsLeft: -1 })),
    ).toEqual([
      'ENG-005: actionsLeft is -1',
      'ENG-005: resolutionTurnsLeft is -1',
    ]);
  });

  it('ENG-005: actionsLeft and resolutionTurnsLeft never increase', () => {
    const before = valid({ actionsLeft: 2, resolutionTurnsLeft: 3 });
    expect(
      violationsOf(valid({ actionsLeft: 1, resolutionTurnsLeft: 3 }), before),
    ).toEqual([]);
    expect(
      violationsOf(valid({ actionsLeft: 3, resolutionTurnsLeft: 4 }), before),
    ).toEqual([
      'ENG-005: actionsLeft rose from 2 to 3',
      'ENG-005: resolutionTurnsLeft rose from 3 to 4',
    ]);
  });

  it('ENG-006: an ending is set if and only if the game is FINISHED', () => {
    expect(
      violationsOf(valid({ phase: 'FINISHED', finishedAt: new Date() })),
    ).toEqual(['ENG-006: phase FINISHED with no ending']);
    expect(
      violationsOf(valid({ phase: 'RESOLUTION', ending: acquitted })),
    ).toEqual(['ENG-006: phase RESOLUTION with an ending']);
  });

  it('ENG-006: finishedAt is set if and only if the game is FINISHED', () => {
    expect(
      violationsOf(valid({ phase: 'FINISHED', ending: acquitted })),
    ).toEqual(['ENG-006: phase FINISHED with no finishedAt']);
    expect(violationsOf(valid({ finishedAt: new Date() }))).toEqual([
      'ENG-006: phase INVESTIGATION with a finishedAt',
    ]);
  });

  it("ENG-007: every item of the ending's requires_items is owned", () => {
    const violations = violationsOf(
      valid({
        phase: 'FINISHED',
        finishedAt: new Date(),
        ending: acquitted,
        done: [done('search_drawer', 1)],
        items: [ref('key'), ref('knife')],
      }),
    );
    expect(violations).toEqual([
      'ENG-007: ending "acquitted" requires "letter"',
    ]);
  });

  it('DATA-005: an owned item of another case is a violation', () => {
    // The foreign item is also never given (ENG-002): both are reported.
    const violations = violationsOf(
      valid({ done: [], items: [ref('letter', OTHER)], turnActions: [] }),
    );
    expect(violations).toContain(
      `DATA-005: item "letter" belongs to case ${OTHER}`,
    );
  });

  it('DATA-005: a reached ending of another case is a violation', () => {
    const violations = violationsOf(
      valid({
        phase: 'FINISHED',
        finishedAt: new Date(),
        ending: { ...ref('convicted', OTHER), requiresItems: [] },
      }),
    );
    expect(violations).toEqual([
      `DATA-005: ending "convicted" belongs to case ${OTHER}`,
    ]);
  });

  it('DATA-005: an action triggered in a turn of another case is a violation', () => {
    const violations = violationsOf(
      valid({ turnActions: [ref('open_door', OTHER)] }),
    );
    expect(violations).toEqual([
      `DATA-005: turn action "open_door" belongs to case ${OTHER}`,
    ]);
  });
});
