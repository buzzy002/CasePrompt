// The invariants of section 1.1 (ENG-001 to ENG-007) and DATA-005, checked on a
// game as stored. The engine tests call assertGameInvariants after every simulated
// turn (1.1); every factory test calls it on what the factory wrote.
import type { Constants } from '../../src/config/config.js';
import { codePointLength } from '../../src/common/text.js';
import type { Phase } from '../../src/generated/prisma/enums.js';
import { type Db, testConfig } from './db.js';

/** A case row as the snapshot sees it: its id, its file id and its case. */
export interface Ref {
  id: string;
  code: string;
  caseId: string;
}

/** Everything the invariants read about one game. */
export interface GameSnapshot {
  id: string;
  caseId: string;
  phase: Phase;
  actionsLeft: number;
  resolutionTurnsLeft: number;
  finishedAt: Date | null;
  /** GameAction rows, with the relations of their action. */
  done: (Ref & {
    doneAt: Date;
    requires: Ref[];
    requiresItems: Ref[];
    gives: Ref[];
  })[];
  /** GameItem rows. */
  items: Ref[];
  ending: (Ref & { requiresItems: Ref[] }) | null;
  conditions: { text: string; position: number }[];
  /** Actions referenced by Turn.actionId. */
  turnActions: Ref[];
}

export type InvariantLimits = Pick<
  Constants,
  'CONDITION_MAX_COUNT' | 'CONDITION_MAX_LENGTH'
>;

export class InvariantError extends Error {
  constructor(
    readonly gameId: string,
    readonly violations: string[],
  ) {
    super(`Game ${gameId} breaks its invariants: ${violations.join('; ')}`);
    this.name = 'InvariantError';
  }
}

const codes = (refs: Ref[]) => refs.map((r) => `"${r.code}"`).join(', ');

/**
 * ENG-003: replays `done` in the order of `doneAt`. Actions done at the same
 * moment may have been applied in any order among themselves, so a group of equal
 * `doneAt` is applied as long as one of its actions can be.
 */
function checkAppliedInOrder(snapshot: GameSnapshot): string[] {
  const groups = new Map<number, GameSnapshot['done']>();
  for (const action of snapshot.done) {
    const time = action.doneAt.getTime();
    groups.set(time, [...(groups.get(time) ?? []), action]);
  }
  const done = new Set<string>();
  const owned = new Set<string>();
  const violations: string[] = [];
  for (const time of [...groups.keys()].sort((a, b) => a - b)) {
    let pending = groups.get(time)!;
    let progress = true;
    while (pending.length > 0 && progress) {
      const ready = pending.filter(
        (a) =>
          a.requires.every((r) => done.has(r.id)) &&
          a.requiresItems.every((i) => owned.has(i.id)),
      );
      progress = ready.length > 0;
      for (const action of ready) {
        done.add(action.id);
        action.gives.forEach((item) => owned.add(item.id));
      }
      pending = pending.filter((a) => !ready.includes(a));
    }
    for (const action of pending) {
      const missing = [
        ...action.requires.filter((r) => !done.has(r.id)),
        ...action.requiresItems.filter((i) => !owned.has(i.id)),
      ];
      violations.push(
        `ENG-003: "${action.code}" was done before ${codes(missing)}`,
      );
      // Count it as applied, so one violation is not repeated for what follows.
      done.add(action.id);
      action.gives.forEach((item) => owned.add(item.id));
    }
  }
  return violations;
}

/**
 * Returns every invariant the snapshot breaks, each prefixed with its rule ID. When
 * `previous` is given (the same game before a turn), also checks that the counters
 * only decreased (ENG-005).
 */
export function checkGameInvariants(
  snapshot: GameSnapshot,
  limits: InvariantLimits,
  previous?: GameSnapshot,
): string[] {
  const violations: string[] = [];
  const caseId = snapshot.caseId;

  // ENG-001, DATA-005: done holds actions of the game's case, once each.
  for (const action of snapshot.done) {
    if (action.caseId !== caseId) {
      violations.push(
        `ENG-001, DATA-005: done action "${action.code}" belongs to case ${action.caseId}`,
      );
    }
  }
  const doneIds = snapshot.done.map((a) => a.id);
  if (new Set(doneIds).size !== doneIds.length) {
    violations.push('ENG-001: done has duplicates');
  }

  // ENG-002: items is exactly the union of the gives of done.
  const given = new Map<string, Ref>();
  snapshot.done.forEach((a) => a.gives.forEach((i) => given.set(i.id, i)));
  const owned = new Map(snapshot.items.map((i) => [i.id, i]));
  const notOwned = [...given.values()].filter((i) => !owned.has(i.id));
  const notGiven = [...owned.values()].filter((i) => !given.has(i.id));
  if (notOwned.length > 0) {
    violations.push(`ENG-002: given but not owned: ${codes(notOwned)}`);
  }
  if (notGiven.length > 0) {
    violations.push(`ENG-002: owned but never given: ${codes(notGiven)}`);
  }
  if (owned.size !== snapshot.items.length) {
    violations.push('ENG-002: items has duplicates');
  }

  // ENG-003
  violations.push(...checkAppliedInOrder(snapshot));

  // ENG-004: conditions.
  const texts = snapshot.conditions.map((c) => c.text.trim());
  if (new Set(texts).size !== texts.length) {
    violations.push('ENG-004: duplicate condition');
  }
  if (texts.length > limits.CONDITION_MAX_COUNT) {
    violations.push(
      `ENG-004: ${texts.length} conditions, at most ${limits.CONDITION_MAX_COUNT}`,
    );
  }
  for (const text of texts) {
    const length = codePointLength(text);
    if (length < 1 || length > limits.CONDITION_MAX_LENGTH) {
      violations.push(
        `ENG-004: condition "${text}" is ${length} characters, 1 to ${limits.CONDITION_MAX_LENGTH} allowed`,
      );
    }
  }

  // ENG-005: counters never negative, and never increase.
  if (snapshot.actionsLeft < 0) {
    violations.push(`ENG-005: actionsLeft is ${snapshot.actionsLeft}`);
  }
  if (snapshot.resolutionTurnsLeft < 0) {
    violations.push(
      `ENG-005: resolutionTurnsLeft is ${snapshot.resolutionTurnsLeft}`,
    );
  }
  if (previous !== undefined) {
    if (snapshot.actionsLeft > previous.actionsLeft) {
      violations.push(
        `ENG-005: actionsLeft rose from ${previous.actionsLeft} to ${snapshot.actionsLeft}`,
      );
    }
    if (snapshot.resolutionTurnsLeft > previous.resolutionTurnsLeft) {
      violations.push(
        `ENG-005: resolutionTurnsLeft rose from ${previous.resolutionTurnsLeft} to ${snapshot.resolutionTurnsLeft}`,
      );
    }
  }

  // ENG-006
  const finished = snapshot.phase === 'FINISHED';
  if (finished !== (snapshot.ending !== null)) {
    violations.push(
      `ENG-006: phase ${snapshot.phase} with ${snapshot.ending === null ? 'no' : 'an'} ending`,
    );
  }
  if (finished !== (snapshot.finishedAt !== null)) {
    violations.push(
      `ENG-006: phase ${snapshot.phase} with ${snapshot.finishedAt === null ? 'no' : 'a'} finishedAt`,
    );
  }

  // ENG-007, DATA-005: the ending.
  if (snapshot.ending !== null) {
    if (snapshot.ending.caseId !== caseId) {
      violations.push(
        `DATA-005: ending "${snapshot.ending.code}" belongs to case ${snapshot.ending.caseId}`,
      );
    }
    const missing = snapshot.ending.requiresItems.filter(
      (i) => !owned.has(i.id),
    );
    if (missing.length > 0) {
      violations.push(
        `ENG-007: ending "${snapshot.ending.code}" requires ${codes(missing)}`,
      );
    }
  }

  // DATA-005: items and triggered actions.
  for (const item of snapshot.items) {
    if (item.caseId !== caseId) {
      violations.push(
        `DATA-005: item "${item.code}" belongs to case ${item.caseId}`,
      );
    }
  }
  for (const action of snapshot.turnActions) {
    if (action.caseId !== caseId) {
      violations.push(
        `DATA-005: turn action "${action.code}" belongs to case ${action.caseId}`,
      );
    }
  }

  return violations;
}

const ref = { select: { id: true, code: true, caseId: true } } as const;

/** Reads what the invariants need about one game. */
export async function loadGameSnapshot(
  db: Db,
  gameId: string,
): Promise<GameSnapshot> {
  const game = await db.game.findUniqueOrThrow({
    where: { id: gameId },
    include: {
      done: {
        include: {
          action: {
            select: {
              ...ref.select,
              requires: ref,
              requiresItems: ref,
              gives: ref,
            },
          },
        },
      },
      items: { include: { item: ref } },
      ending: { select: { ...ref.select, requiresItems: ref } },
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
  previous?: GameSnapshot;
  /** Default: from the config module (testConfig). */
  limits?: InvariantLimits;
}

/**
 * Throws an InvariantError listing every invariant of 1.1 and DATA-005 the stored
 * game breaks. Returns the snapshot, to pass as `previous` after the next turn.
 */
export async function assertGameInvariants(
  db: Db,
  gameId: string,
  options: AssertOptions = {},
): Promise<GameSnapshot> {
  const snapshot = await loadGameSnapshot(db, gameId);
  const violations = checkGameInvariants(
    snapshot,
    options.limits ?? testConfig().constants,
    options.previous,
  );
  if (violations.length > 0) {
    throw new InvariantError(gameId, violations);
  }
  return snapshot;
}
