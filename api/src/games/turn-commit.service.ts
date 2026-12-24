import { Injectable, Logger } from '@nestjs/common';
import { errorName } from '../common/error-name.js';
import { AppException } from '../common/errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TurnContext, TurnPhase } from './turn-guard.service.js';

/** The turn was discarded: its lock was taken over, or its game deleted (ENG-044). */
class TurnDiscardedError extends Error {
  constructor() {
    super('The turn no longer holds its game lock.');
    this.name = 'TurnDiscardedError';
  }
}

/** The Turn to store (ENG-053); its phase is never FINISHED (DATA-021). */
export interface TurnToStore {
  phase: TurnPhase;
  /** ENG-021: as typed, trimmed. */
  playerText: string;
  narration: string;
}

/** The columns of the Game row that a turn changes. */
export type GameChanges = Pick<
  Prisma.GameUncheckedUpdateManyInput,
  'phase' | 'actionsLeft' | 'resolutionTurnsLeft' | 'finishedAt'
>;

/** The transaction of a successful turn, shared by both turn routes (E6, E8). */
@Injectable()
export class TurnCommitService {
  private readonly logger = new Logger('TurnCommit');

  constructor(private readonly prisma: PrismaService) {}

  /**
   * One transaction: the changes of the Game row, then `effects`, then the Turn. The
   * first write is conditioned on the turn still holding its lock, so a turn whose
   * lock was taken over, or whose user was deleted with the game (ENG-044), is
   * discarded. The lock is released in the same transaction, so it cannot outlive a
   * committed turn. `effects` returns the id of the triggered action row, or null.
   * Returns the Turn's number (ENG-055).
   *
   * If the transaction fails: 500 INTERNAL_ERROR, the state is unchanged, and the call
   * log row keeps `success = true` (ENG-044), since it was written before.
   */
  async commit(
    context: TurnContext,
    turn: TurnToStore,
    changes: GameChanges,
    effects: (tx: Prisma.TransactionClient) => Promise<string | null>,
  ): Promise<number> {
    const { gameId, claimedAt } = context;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.game.updateMany({
          where: { id: gameId, turnStartedAt: claimedAt },
          data: { ...changes, turnStartedAt: null }, // DATA-009
        });
        if (claimed.count === 0) {
          throw new TurnDiscardedError();
        }

        const actionId = await effects(tx);

        // ENG-053, ENG-055: numbered across both phases, failed attempts excluded.
        const previous = await tx.turn.aggregate({
          where: { gameId },
          _max: { number: true },
        });
        const number = (previous._max.number ?? 0) + 1;
        await tx.turn.create({
          data: {
            gameId,
            number,
            phase: turn.phase,
            playerText: turn.playerText,
            narration: turn.narration,
            actionId,
          },
        });
        return number;
      });
    } catch (error) {
      // AI-051: never the error's message, it may quote the player's text.
      this.logger.error(
        `Turn transaction failed: game ${gameId}, ${errorName(error)}`,
      );
      throw new AppException('INTERNAL_ERROR', 'Internal server error.');
    }
  }
}
