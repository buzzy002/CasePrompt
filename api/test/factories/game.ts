// Test factory of Game, with its GameAction, GameItem and Condition rows
// (DATA-004). By default it only builds states the engine can reach (1.1, 1.2).
import type { Constants } from '../../src/config/config.js';
import { codePointLength } from '../../src/common/text.js';
import type { Game } from '../../src/generated/prisma/client.js';
import type { Phase } from '../../src/generated/prisma/enums.js';
import { type Db, FactoryError, refuseUnlessUnsafe, testConfig } from './db.js';

export type GameConstants = Pick<
  Constants,
  | 'RESOLUTION_TURN_LIMIT'
  | 'CONDITION_MAX_COUNT'
  | 'CONDITION_MAX_LENGTH'
  | 'MAX_UNUSABLE_ANSWERS_PER_GAME'
>;

export interface GameOverrides {
  /** Codes of the actions done, applied in this order (ENG-003). */
  done?: string[];
  /** Texts of the conditions, stored trimmed with positions 1..n (DATA-020). */
  conditions?: string[];
  /** Default: INVESTIGATION (ENG-010). */
  phase?: Phase;
  /** Code of the reached ending; required when phase is FINISHED (ENG-006, ENG-007). */
  ending?: string | null;
  /**
   * Default: the case's action_limit minus one turn per done action (ENG-010,
   * ENG-052). Never higher, since each done action took a turn.
   */
  actionsLeft?: number;
  /**
   * Default: RESOLUTION_TURN_LIMIT (ENG-010), minus the turn that reached the
   * ending when FINISHED (ENG-076). Never higher.
   */
  resolutionTurnsLeft?: number;
  /** Default: 0 (ENG-010). */
  unusableAnswers?: number;
  startedAt?: Date;
  /** Default: now when FINISHED, null otherwise (ENG-006). */
  finishedAt?: Date | null;
  /** The turn lock (DATA-009). Default: null. */
  turnStartedAt?: Date | null;
  /**
   * Codes of the owned items, in place of the union of `gives` (ENG-002).
   * Only with `unsafe`: no code path of the engine sets items directly.
   */
  items?: string[];
  /** Default: from the config module (testConfig). */
  constants?: GameConstants;
  /** Allows a state the engine never reaches, for tests of its own checks. */
  unsafe?: boolean;
}

/**
 * Creates a game of `kase` for `user`. The done actions are applied in the given
 * order, refusing any whose `requires` or `requires_items` are not met (ENG-003);
 * the owned items are exactly the union of their `gives` (ENG-002), gained when the
 * first action giving them was done (ENG-090).
 */
export async function createGame(
  db: Db,
  user: { id: string },
  kase: { id: string },
  overrides: GameOverrides = {},
): Promise<Game> {
  const constants = overrides.constants ?? testConfig().constants;
  const content = await db.case.findUniqueOrThrow({
    where: { id: kase.id },
    include: {
      actions: {
        include: {
          requires: { select: { code: true } },
          requiresItems: { select: { code: true } },
          gives: { select: { code: true } },
        },
      },
      items: true,
      endings: { include: { requiresItems: { select: { code: true } } } },
    },
  });
  const actions = new Map(content.actions.map((a) => [a.code, a]));
  const items = new Map(content.items.map((i) => [i.code, i]));
  const problems: string[] = [];

  // ENG-001, ENG-003: apply the done actions in order. An unknown or repeated
  // code cannot be written at all, so it is refused even when unsafe.
  const doneCodes = overrides.done ?? [];
  const done = new Set<string>();
  /** Item code -> index in doneCodes of the first action that gave it. */
  const gained = new Map<string, number>();
  for (const [index, code] of doneCodes.entries()) {
    const action = actions.get(code);
    if (action === undefined) {
      throw new FactoryError([
        `ENG-001: "${code}" is not an action of case ${kase.id}`,
      ]);
    }
    if (done.has(code)) {
      throw new FactoryError([`ENG-001: "${code}" is done twice`]);
    }
    const missing = [
      ...action.requires.map((r) => r.code).filter((r) => !done.has(r)),
      ...action.requiresItems.map((i) => i.code).filter((i) => !gained.has(i)),
    ];
    if (missing.length > 0) {
      problems.push(
        `ENG-003: "${code}" applied before ${missing.map((m) => `"${m}"`).join(', ')}`,
      );
    }
    done.add(code);
    for (const { code: item } of action.gives) {
      if (!gained.has(item)) {
        gained.set(item, index);
      }
    }
  }

  // ENG-002: the owned items are the union of gives, unless unsafe overrides them.
  let owned: [code: string, index: number][] = [...gained];
  if (overrides.items !== undefined) {
    refuseUnlessUnsafe(
      ['ENG-002: items are only ever the union of the gives of done actions'],
      overrides.unsafe,
    );
    owned = overrides.items.map((code, index) => [code, index]);
  }
  for (const [code] of owned) {
    if (!items.has(code)) {
      throw new FactoryError([
        `DATA-005: "${code}" is not an item of case ${kase.id}`,
      ]);
    }
  }
  const ownedCodes = new Set(owned.map(([code]) => code));

  // ENG-004: conditions, stored trimmed.
  const conditions = (overrides.conditions ?? []).map((text) => text.trim());
  if (new Set(conditions).size !== conditions.length) {
    problems.push('ENG-004: duplicate condition');
  }
  if (conditions.length > constants.CONDITION_MAX_COUNT) {
    problems.push(
      `ENG-004: ${conditions.length} conditions, at most ${constants.CONDITION_MAX_COUNT}`,
    );
  }
  for (const text of conditions) {
    const length = codePointLength(text);
    if (length < 1 || length > constants.CONDITION_MAX_LENGTH) {
      problems.push(
        `ENG-004: condition "${text}" is ${length} characters, 1 to ${constants.CONDITION_MAX_LENGTH} allowed`,
      );
    }
  }

  // ENG-005, ENG-010: the counters.
  const phase = overrides.phase ?? 'INVESTIGATION';
  // ENG-052: every done action was triggered by a turn, which used one.
  const maxActionsLeft = content.actionLimit - doneCodes.length;
  // ENG-076: the turn that finishes the game uses a resolution turn.
  const maxResolutionTurnsLeft =
    constants.RESOLUTION_TURN_LIMIT - (phase === 'FINISHED' ? 1 : 0);
  const actionsLeft = overrides.actionsLeft ?? maxActionsLeft;
  const resolutionTurnsLeft =
    overrides.resolutionTurnsLeft ?? maxResolutionTurnsLeft;
  const unusableAnswers = overrides.unusableAnswers ?? 0;
  if (actionsLeft < 0 || resolutionTurnsLeft < 0) {
    problems.push(
      'ENG-005: actionsLeft and resolutionTurnsLeft are at least 0',
    );
  }
  if (actionsLeft > maxActionsLeft) {
    problems.push(
      `ENG-052: actionsLeft ${actionsLeft} is above the action_limit ${content.actionLimit} minus ${doneCodes.length} done actions`,
    );
  }
  if (resolutionTurnsLeft > maxResolutionTurnsLeft) {
    problems.push(
      `ENG-076: resolutionTurnsLeft ${resolutionTurnsLeft} is above ${maxResolutionTurnsLeft}`,
    );
  }
  if (phase === 'INVESTIGATION' && actionsLeft === 0) {
    problems.push('ENG-054: an investigation with actionsLeft 0 is over');
  }
  if (phase === 'RESOLUTION' && resolutionTurnsLeft === 0) {
    problems.push(
      'ENG-074: the final resolution turn always reaches an ending',
    );
  }
  if (
    unusableAnswers < 0 ||
    unusableAnswers > constants.MAX_UNUSABLE_ANSWERS_PER_GAME
  ) {
    problems.push(
      `ENG-043: unusableAnswers is 0 to ${constants.MAX_UNUSABLE_ANSWERS_PER_GAME}`,
    );
  }

  // ENG-006, ENG-007: the ending.
  const endingCode = overrides.ending ?? null;
  const ending =
    endingCode === null
      ? null
      : content.endings.find((e) => e.code === endingCode);
  if (ending === undefined) {
    throw new FactoryError([
      `DATA-005: "${endingCode}" is not an ending of case ${kase.id}`,
    ]);
  }
  if ((phase === 'FINISHED') !== (ending !== null)) {
    problems.push('ENG-006: an ending is set if and only if phase is FINISHED');
  }
  const unowned = (ending?.requiresItems ?? [])
    .map((i) => i.code)
    .filter((code) => !ownedCodes.has(code));
  if (unowned.length > 0) {
    problems.push(
      `ENG-007: ending "${endingCode}" requires ${unowned.map((c) => `"${c}"`).join(', ')}`,
    );
  }
  const finishedAt =
    overrides.finishedAt !== undefined
      ? overrides.finishedAt
      : phase === 'FINISHED'
        ? new Date()
        : null;
  if ((phase === 'FINISHED') !== (finishedAt !== null)) {
    problems.push(
      'ENG-006: finishedAt is set if and only if phase is FINISHED',
    );
  }

  refuseUnlessUnsafe(problems, overrides.unsafe);

  // Actions are done 1 ms apart in the given order, so `doneAt` keeps it
  // (ENG-003) and `gainedAt` orders the evidence file (ENG-090).
  const startedAt = overrides.startedAt ?? new Date();
  const at = (index: number) => new Date(startedAt.getTime() + index + 1);
  return db.game.create({
    data: {
      userId: user.id,
      caseId: kase.id,
      phase,
      actionsLeft,
      resolutionTurnsLeft,
      unusableAnswers,
      endingId: ending?.id ?? null,
      turnStartedAt: overrides.turnStartedAt ?? null,
      startedAt,
      finishedAt,
      done: {
        create: doneCodes.map((code, index) => ({
          actionId: actions.get(code)!.id,
          doneAt: at(index),
        })),
      },
      items: {
        create: owned.map(([code, index]) => ({
          itemId: items.get(code)!.id,
          gainedAt: at(index),
        })),
      },
      conditions: {
        create: conditions.map((text, index) => ({
          text,
          position: index + 1,
        })),
      },
    },
  });
}
