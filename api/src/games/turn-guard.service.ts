import { Injectable, Logger } from '@nestjs/common';
import { errorName } from '../common/error-name.js';
import { AppException } from '../common/errors.js';
import { AppConfig } from '../config/config.js';
import type { CaseData, GameState } from '../engine/types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { gameNotFound } from './game-id.pipe.js';
import { GameStateRepository } from './game-state.repository.js';

/** What a turn gets once every check of section 1.3 passed. */
export interface TurnContext {
  gameId: string;
  caseId: string;
  /** The state read with the lock held (1.3, step 6): the turn works from it. */
  state: GameState;
  caseData: CaseData;
  /**
   * The `turnStartedAt` this turn wrote (DATA-009). A write that must only happen while
   * the turn still holds its lock filters on it: a lock taken over as abandoned, or a
   * game deleted with its user (ENG-044), then matches no row.
   */
  claimedAt: Date;
}

/** The phase a turn route expects (ENG-014): never FINISHED. */
export type TurnPhase = 'INVESTIGATION' | 'RESOLUTION';

/**
 * The checks shared by the two turn routes and the early resolution (section 1.3,
 * steps 4 to 6; ENG-015, API-023, API-024), and the turn lock (ENG-023, DATA-009).
 * Steps 1 to 3 (authentication, rate limit, shape) run before, in the guards and
 * pipes of the route (API-007).
 */
@Injectable()
export class TurnGuardService {
  private readonly logger = new Logger('TurnGuard');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly games: GameStateRepository,
  ) {}

  /**
   * Runs `fn` with the turn lock of the game held, after the checks of 1.3 in
   * their order: ownership (404 NOT_FOUND, ENG-020), then the lock (409
   * TURN_IN_PROGRESS, ENG-023), then, with the lock held and the state read from
   * the database: finished (409 GAME_FINISHED, ENG-013), wrong phase (409
   * WRONG_PHASE, ENG-014), blocked (409 GAME_BLOCKED, ENG-043). None of them calls
   * the model. The lock is released on every exit path after it was claimed,
   * including a rejection of step 6 and an exception inside `fn` (DATA-009).
   */
  async withTurnLock<T>(
    userId: string,
    gameId: string,
    expectedPhase: TurnPhase,
    fn: (context: TurnContext) => Promise<T>,
  ): Promise<T> {
    // Step 4, ENG-020: the same 404 for an unknown game and another player's game.
    const game = await this.prisma.game.findFirst({
      where: { id: gameId, userId },
      select: { id: true, caseId: true },
    });
    if (game === null) {
      throw gameNotFound();
    }

    // Step 5, DATA-009: ONE conditional update claims the lock. A lock older than
    // AI_TIMEOUT_MS + TURN_LOCK_MARGIN_MS belongs to a crashed turn and is taken over.
    const { AI_TIMEOUT_MS, TURN_LOCK_MARGIN_MS } = this.config.constants;
    const claimedAt = new Date();
    const abandonedBefore = new Date(
      claimedAt.getTime() - AI_TIMEOUT_MS - TURN_LOCK_MARGIN_MS,
    );
    const claim = await this.prisma.game.updateMany({
      where: {
        id: gameId,
        userId,
        OR: [
          { turnStartedAt: null },
          { turnStartedAt: { lt: abandonedBefore } },
        ],
      },
      data: { turnStartedAt: claimedAt },
    });
    if (claim.count === 0) {
      throw new AppException(
        'TURN_IN_PROGRESS',
        'Your previous action is still being played.',
      );
    }

    try {
      // Step 6: the state is read with the lock held; the turn uses this one.
      const caseData = await this.games.loadCaseData(this.prisma, game.caseId);
      const state = await this.games.loadGameState(
        this.prisma,
        gameId,
        caseData,
      );
      this.checkState(state, expectedPhase);
      return await fn({
        gameId,
        caseId: game.caseId,
        state,
        caseData,
        claimedAt,
      });
    } finally {
      await this.release(gameId, claimedAt);
    }
  }

  /**
   * DATA-009: releases only this turn's own claim. If it was taken over as abandoned
   * meanwhile, the newer turn keeps its lock. A failed release is logged and
   * swallowed, so it never hides what the turn did: its lock then counts as abandoned
   * after AI_TIMEOUT_MS + TURN_LOCK_MARGIN_MS.
   */
  private async release(gameId: string, claimedAt: Date): Promise<void> {
    try {
      await this.prisma.game.updateMany({
        where: { id: gameId, turnStartedAt: claimedAt },
        data: { turnStartedAt: null },
      });
    } catch (error) {
      // AI-051: the name only, a database error message may hold a player's text.
      this.logger.error(
        `Turn lock release failed: game ${gameId}, ${errorName(error)}`,
      );
    }
  }

  /** Step 6 of 1.3, in this order: GAME_FINISHED, WRONG_PHASE, GAME_BLOCKED. */
  private checkState(state: GameState, expectedPhase: TurnPhase): void {
    if (state.phase === 'FINISHED') {
      throw new AppException('GAME_FINISHED', 'This game is over.');
    }
    if (state.phase !== expectedPhase) {
      throw new AppException(
        'WRONG_PHASE',
        'This game has moved on. Reload the page.',
      );
    }
    if (
      state.unusableAnswers >=
      this.config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME
    ) {
      throw new AppException(
        'GAME_BLOCKED',
        'The game master cannot continue this game. Start a new one.',
      );
    }
  }
}
