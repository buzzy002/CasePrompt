// Test factory of Turn (ENG-053, ENG-055, DATA-021).
import type { Constants } from '../../src/config/config.js';
import { codePointLength } from '../../src/common/text.js';
import type { Turn } from '../../src/generated/prisma/client.js';
import type { Phase } from '../../src/generated/prisma/enums.js';
import {
  type Db,
  FactoryError,
  inTransaction,
  refuseUnlessUnsafe,
  testConfig,
} from './db.js';

export type TurnConstants = Pick<
  Constants,
  'PLAYER_TEXT_MAX' | 'NARRATION_MAX'
>;

export interface TurnOverrides {
  /** Default: the game's phase, or RESOLUTION for a finished game. */
  phase?: Phase;
  /** The player's text, stored trimmed (ENG-021). */
  text?: string;
  /** Stored trimmed (ENG-035). */
  narration?: string;
  /** Code of the action this turn triggered: a done action of the game's case. */
  actionCode?: string | null;
  createdAt?: Date;
  /** Default: from the config module (testConfig). */
  constants?: TurnConstants;
  /** Allows a turn the engine never stores, for tests of its own checks. */
  unsafe?: boolean;
}

function lengthProblem(
  rule: string,
  name: string,
  value: string,
  max: number,
): string[] {
  const length = codePointLength(value);
  return length >= 1 && length <= max
    ? []
    : [`${rule}: ${name} is ${length} characters, 1 to ${max} allowed`];
}

/** Stores the next Turn of a game: number = last number + 1, from 1 (ENG-055). */
export async function createTurn(
  db: Db,
  game: { id: string },
  overrides: TurnOverrides = {},
): Promise<Turn> {
  const constants = overrides.constants ?? testConfig().constants;
  return inTransaction(db, async (tx) => {
    const state = await tx.game.findUniqueOrThrow({
      where: { id: game.id },
      include: {
        done: { include: { action: { select: { code: true } } } },
        turns: { select: { number: true, phase: true, actionId: true } },
      },
    });
    const phase =
      overrides.phase ??
      (state.phase === 'FINISHED' ? 'RESOLUTION' : state.phase);
    const text = (overrides.text ?? 'I look around the room.').trim();
    const narration = (
      overrides.narration ??
      'You look around in silence. Nothing seems to have moved.'
    ).trim();
    const actionCode = overrides.actionCode ?? null;
    const problems = [
      ...lengthProblem('ENG-021', 'text', text, constants.PLAYER_TEXT_MAX),
      ...lengthProblem(
        'ENG-035',
        'narration',
        narration,
        constants.NARRATION_MAX,
      ),
    ];

    // DATA-021: never FINISHED, and no action in the resolution.
    if (phase === 'FINISHED') {
      problems.push('DATA-021: a turn is never in the FINISHED phase');
    }
    if (phase === 'RESOLUTION' && actionCode !== null) {
      problems.push('DATA-021: a resolution turn triggers no action');
    }
    // ENG-011, ENG-013: phases only move forward.
    if (phase === 'RESOLUTION' && state.phase === 'INVESTIGATION') {
      problems.push('ENG-011: a resolution turn in a game still investigating');
    }
    if (
      phase === 'INVESTIGATION' &&
      state.turns.some((t) => t.phase === 'RESOLUTION')
    ) {
      problems.push(
        'ENG-011: an investigation turn after the resolution began',
      );
    }

    let actionId: string | null = null;
    if (actionCode !== null) {
      const action = await tx.action.findUnique({
        where: { caseId_code: { caseId: state.caseId, code: actionCode } },
      });
      if (action === null) {
        throw new FactoryError([
          `DATA-005: "${actionCode}" is not an action of case ${state.caseId}`,
        ]);
      }
      actionId = action.id;
      // ENG-050, ENG-053: the triggered action was added to done, once.
      if (!state.done.some((d) => d.actionId === action.id)) {
        problems.push(`ENG-050: "${actionCode}" is not done in this game`);
      }
      if (state.turns.some((t) => t.actionId === action.id)) {
        problems.push(`ENG-050: "${actionCode}" was already triggered`);
      }
    }

    refuseUnlessUnsafe(problems, overrides.unsafe);

    const last = Math.max(0, ...state.turns.map((t) => t.number));
    return tx.turn.create({
      data: {
        gameId: game.id,
        number: last + 1,
        phase,
        playerText: text,
        narration,
        actionId,
        createdAt: overrides.createdAt,
      },
    });
  });
}
