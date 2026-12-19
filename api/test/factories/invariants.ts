// The invariants of section 1.1 (ENG-001 to ENG-007) and DATA-005, checked on a
// game as stored. The rules themselves are the engine's (checkInvariants of
// src/engine/invariants.ts): this file only reads the stored game as a GameState,
// and adds what a GameState cannot show. The engine tests call
// assertGameInvariants after every simulated turn (1.1); every factory test calls
// it on what the factory wrote.
import { checkInvariants } from '../../src/engine/invariants.js';
import type {
  CaseData,
  EngineLimits,
  GameState,
  Phase,
} from '../../src/engine/types.js';
import { loadCaseData } from './case-data.js';
import { type Db, testConfig } from './db.js';

/** A row of case content referenced by the game: its file id and its case. */
export interface Ref {
  code: string;
  caseId: string;
}

/** A game as stored, with the case of every row it references (DATA-005). */
export interface StoredGame {
  id: string;
  caseId: string;
  phase: Phase;
  actionsLeft: number;
  resolutionTurnsLeft: number;
  unusableAnswers: number;
  startedAt: Date;
  finishedAt: Date | null;
  /** GameAction rows. */
  done: (Ref & { doneAt: Date })[];
  /** GameItem rows. */
  items: Ref[];
  ending: Ref | null;
  /** In ascending position (DATA-020). */
  conditions: { text: string; position: number }[];
  /** Actions referenced by Turn.actionId. */
  turnActions: Ref[];
}

export type InvariantLimits = EngineLimits;

export class InvariantError extends Error {
  constructor(
    readonly gameId: string,
    readonly violations: string[],
  ) {
    super(`Game ${gameId} breaks its invariants: ${violations.join('; ')}`);
    this.name = 'InvariantError';
  }
}

/**
 * The id the engine sees for a row. A row of another case gets a name no file id
 * can have (ids never contain "/", CASE-011), so the engine finds it in no case.
 */
function idOf(ref: Ref, caseId: string): string {
  return ref.caseId === caseId ? ref.code : `${ref.caseId}/${ref.code}`;
}

/**
 * ENG-003: the done actions in the order they were applied, by `doneAt`. Actions
 * done at the same moment may have been applied in any order among themselves, so
 * within such a group each action comes as soon as it could have been applied;
 * those that never could come last, for the engine to report.
 */
export function doneInOrder(stored: StoredGame, caseData: CaseData): string[] {
  const groups = new Map<number, string[]>();
  for (const row of stored.done) {
    const time = row.doneAt.getTime();
    groups.set(time, [...(groups.get(time) ?? []), idOf(row, stored.caseId)]);
  }
  const order: string[] = [];
  const done = new Set<string>();
  const owned = new Set<string>();
  const apply = (id: string) => {
    order.push(id);
    done.add(id);
    caseData.actions.get(id)?.gives.forEach((item) => owned.add(item));
  };
  for (const time of [...groups.keys()].sort((a, b) => a - b)) {
    let pending = groups.get(time)!;
    let ready: string[];
    do {
      ready = pending.filter((id) => {
        const action = caseData.actions.get(id);
        return (
          action !== undefined &&
          action.requires.every((r) => done.has(r)) &&
          action.requiresItems.every((i) => owned.has(i))
        );
      });
      ready.forEach(apply);
      pending = pending.filter((id) => !ready.includes(id));
    } while (ready.length > 0);
    pending.forEach(apply);
  }
  return order;
}

/** The stored game as the engine's state (DATA-004). */
export function toGameState(stored: StoredGame, caseData: CaseData): GameState {
  return {
    phase: stored.phase,
    done: new Set(doneInOrder(stored, caseData)),
    items: new Set(stored.items.map((ref) => idOf(ref, stored.caseId))),
    conditions: stored.conditions.map((c) => c.text),
    actionsLeft: stored.actionsLeft,
    resolutionTurnsLeft: stored.resolutionTurnsLeft,
    endingId: stored.ending && idOf(stored.ending, stored.caseId),
    unusableAnswers: stored.unusableAnswers,
    startedAt: stored.startedAt,
    finishedAt: stored.finishedAt,
  };
}

/**
 * Returns every invariant the stored game breaks, each starting with its rule ID:
 * the engine's checkInvariants, then what its GameState cannot show. When
 * `previous` is given (the same game before a turn), also checks that the counters
 * only decreased (ENG-005).
 */
export function checkGameInvariants(
  stored: StoredGame,
  caseData: CaseData,
  limits: InvariantLimits,
  previous?: StoredGame,
): string[] {
  const violations = checkInvariants(
    toGameState(stored, caseData),
    caseData,
    limits,
  );

  // ENG-001: done is a set in the engine; the rows could still repeat an action.
  const doneIds = stored.done.map((row) => idOf(row, stored.caseId));
  if (new Set(doneIds).size !== doneIds.length) {
    violations.push('ENG-001: done has duplicates');
  }
  // DATA-005: the engine reports a foreign action as unknown (ENG-001); say why.
  // Turn.actionId is not part of the engine's state at all.
  for (const [what, refs] of [
    ['done action', stored.done],
    ['turn action', stored.turnActions],
  ] as const) {
    for (const ref of refs) {
      if (ref.caseId !== stored.caseId) {
        violations.push(
          `DATA-005: ${what} "${ref.code}" belongs to case ${ref.caseId}`,
        );
      }
    }
  }
  // ENG-005: the counters never increase, which takes two states to see.
  if (previous !== undefined) {
    for (const name of ['actionsLeft', 'resolutionTurnsLeft'] as const) {
      if (stored[name] > previous[name]) {
        violations.push(
          `ENG-005: ${name} rose from ${previous[name]} to ${stored[name]}`,
        );
      }
    }
  }
  return violations;
}

const ref = { select: { code: true, caseId: true } } as const;

/** Reads what the invariants need about one game. */
export async function loadStoredGame(
  db: Db,
  gameId: string,
): Promise<StoredGame> {
  const game = await db.game.findUniqueOrThrow({
    where: { id: gameId },
    include: {
      done: { include: { action: ref } },
      items: { include: { item: ref } },
      ending: ref,
      conditions: { orderBy: { position: 'asc' } },
      turns: {
        where: { actionId: { not: null } },
        include: { action: ref },
      },
    },
  });
  return {
    id: game.id,
    caseId: game.caseId,
    phase: game.phase,
    actionsLeft: game.actionsLeft,
    resolutionTurnsLeft: game.resolutionTurnsLeft,
    unusableAnswers: game.unusableAnswers,
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
    done: game.done.map((d) => ({ ...d.action, doneAt: d.doneAt })),
    items: game.items.map((i) => i.item),
    ending: game.ending,
    conditions: game.conditions.map(({ text, position }) => ({
      text,
      position,
    })),
    turnActions: game.turns.flatMap((t) => (t.action ? [t.action] : [])),
  };
}

export interface AssertOptions {
  /** The same game before the operation under test (ENG-005). */
  previous?: StoredGame;
  /** Default: from the config module (testConfig). */
  limits?: InvariantLimits;
}

/**
 * Throws an InvariantError listing every invariant of 1.1 and DATA-005 the stored
 * game breaks. Returns the stored game, to pass as `previous` after the next turn.
 */
export async function assertGameInvariants(
  db: Db,
  gameId: string,
  options: AssertOptions = {},
): Promise<StoredGame> {
  const stored = await loadStoredGame(db, gameId);
  const caseData = await loadCaseData(db, stored.caseId);
  const violations = checkGameInvariants(
    stored,
    caseData,
    options.limits ?? testConfig().constants,
    options.previous,
  );
  if (violations.length > 0) {
    throw new InvariantError(gameId, violations);
  }
  return stored;
}
