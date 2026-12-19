// Unit tests of checkGameInvariants (ENG-001 to ENG-007, DATA-005) on stored games
// built in memory: no database. The rules are the engine's checkInvariants; these
// tests check how a stored game is read for it, and what is added on top.
import { caseDataFromFile } from './case-data.js';
import { testCaseFile } from './case-file.js';
import { defaultConstants } from './db.js';
import {
  checkGameInvariants,
  doneInOrder,
  type Ref,
  type StoredGame,
} from './invariants.js';

const CASE = 'test-office';
const OTHER = 'other-case';
const limits = defaultConstants();
const caseData = caseDataFromFile(testCaseFile());

const ref = (code: string, caseId = CASE): Ref => ({ code, caseId });
const done = (code: string, at: number, caseId = CASE) => ({
  ...ref(code, caseId),
  doneAt: new Date(at),
});

/** A state the engine can reach: drawer searched, door and chest opened. */
function valid(overrides: Partial<StoredGame> = {}): StoredGame {
  return {
    id: 'game',
    caseId: CASE,
    phase: 'INVESTIGATION',
    actionsLeft: 3,
    resolutionTurnsLeft: limits.RESOLUTION_TURN_LIMIT,
    unusableAnswers: 0,
    startedAt: new Date(0),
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

const finished = {
  phase: 'FINISHED',
  ending: ref('acquitted'),
  finishedAt: new Date(),
} as const;

function violationsOf(stored: StoredGame, previous?: StoredGame) {
  return checkGameInvariants(stored, caseData, limits, previous);
}

describe('checkGameInvariants', () => {
  it('ENG-001 to ENG-007, DATA-005: a reachable state has no violation', () => {
    expect(violationsOf(valid())).toEqual([]);
    expect(
      violationsOf(
        valid({ done: [], items: [], conditions: [], turnActions: [] }),
      ),
    ).toEqual([]);
    expect(violationsOf(valid(finished))).toEqual([]);
  });

  it("ENG-001, DATA-005: a done action of another case is not in the game's case", () => {
    const violations = violationsOf(
      valid({ done: [done('open_door', 1, OTHER)], items: [] }),
    );
    expect(violations).toEqual([
      `ENG-001: action ${OTHER}/open_door is not in the case`,
      `DATA-005: done action "open_door" belongs to case ${OTHER}`,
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
    expect(violations).toEqual(['ENG-002: item letter was given by no action']);
  });

  it('ENG-002: an item given by a done action but not owned is a violation', () => {
    expect(violationsOf(valid({ items: [ref('key')] }))).toEqual([
      'ENG-002: item knife was given but is not owned',
      'ENG-002: item letter was given but is not owned',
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
      'ENG-003: action open_chest was done too early',
    ]);
  });

  it('ENG-003: an action done before one of its requires_items was owned is a violation', () => {
    const violations = violationsOf(
      valid({
        done: [
          done('read_letter', 1),
          done('open_door', 2),
          done('open_chest', 3),
        ],
        // read_letter gives the key, which is owned (ENG-002).
        items: [ref('letter'), ref('key')],
        turnActions: [],
      }),
    );
    expect(violations).toEqual([
      'ENG-003: action read_letter was done too early',
    ]);
  });

  it('ENG-003: actions done at the same moment may have been applied in any order', () => {
    const stored = valid({
      done: [
        done('open_chest', 5),
        done('search_drawer', 5),
        done('open_door', 5),
      ],
    });
    expect(doneInOrder(stored, caseData)).toEqual([
      'search_drawer',
      'open_door',
      'open_chest',
    ]);
    expect(violationsOf(stored)).toEqual([]);
  });

  it('ENG-003: actions are replayed in doneAt order, not in row order', () => {
    const stored = valid({
      done: [
        done('open_chest', 3),
        done('open_door', 2),
        done('search_drawer', 1),
      ],
    });
    expect(violationsOf(stored)).toEqual([]);
  });

  it('ENG-004: conditions have no duplicates, after trimming, case-sensitively', () => {
    expect(
      violationsOf(
        valid({
          conditions: [
            { text: 'Tired', position: 1 },
            { text: ' Tired ', position: 2 },
          ],
        }),
      ),
    ).toEqual(['ENG-004: duplicate condition']);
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
    ).toEqual(['ENG-004: too many conditions']);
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
    ).toEqual([`ENG-004: condition of ${max + 1} characters`]);
    expect(
      violationsOf(valid({ conditions: [{ text: '   ', position: 1 }] })),
    ).toEqual(['ENG-004: condition of 0 characters']);
  });

  it('ENG-005: actionsLeft and resolutionTurnsLeft are never negative', () => {
    expect(
      violationsOf(valid({ actionsLeft: -1, resolutionTurnsLeft: -1 })),
    ).toEqual([
      'ENG-005: actionsLeft is negative',
      'ENG-005: resolutionTurnsLeft is negative',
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
    expect(violationsOf(valid({ ...finished, ending: null }))).toEqual([
      'ENG-006: endingId does not match the phase',
    ]);
    expect(
      violationsOf(valid({ phase: 'RESOLUTION', ending: ref('acquitted') })),
    ).toEqual(['ENG-006: endingId does not match the phase']);
  });

  it('ENG-006: finishedAt is set if and only if the game is FINISHED', () => {
    expect(violationsOf(valid({ ...finished, finishedAt: null }))).toEqual([
      'ENG-006: finishedAt does not match the phase',
    ]);
    expect(violationsOf(valid({ finishedAt: new Date() }))).toEqual([
      'ENG-006: finishedAt does not match the phase',
    ]);
  });

  it("ENG-007: every item of the ending's requires_items is owned", () => {
    const violations = violationsOf(
      valid({
        ...finished,
        done: [done('search_drawer', 1)],
        items: [ref('key'), ref('knife')],
      }),
    );
    expect(violations).toEqual(['ENG-007: ending acquitted is not reachable']);
  });

  it('DATA-005: an owned item of another case is a violation', () => {
    // The foreign item is also never given (ENG-002): both are reported.
    const violations = violationsOf(
      valid({ done: [], items: [ref('letter', OTHER)], turnActions: [] }),
    );
    expect(violations).toContain(
      `DATA-005: item ${OTHER}/letter is not in the case`,
    );
  });

  it('DATA-005: a reached ending of another case is a violation', () => {
    const violations = violationsOf(
      valid({ ...finished, ending: ref('convicted', OTHER) }),
    );
    expect(violations).toEqual([
      `DATA-005: ending ${OTHER}/convicted is not in the case`,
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
