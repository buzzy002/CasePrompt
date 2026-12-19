import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GameViewRepository } from './game-view.repository.js';
import type { GameView } from './mappers.js';
import { TurnGuardService } from './turn-guard.service.js';

/** The early resolution, "Go to trial" (ENG-011, ENG-015, API-024). */
@Injectable()
export class ResolutionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly guard: TurnGuardService,
    private readonly views: GameViewRepository,
  ) {}

  /**
   * ENG-015: runs the checks of 1.3 with the turn lock (an investigation game
   * only, so WRONG_PHASE in the resolution), then moves the game to RESOLUTION.
   * No model call, `actionsLeft` unchanged, no Turn stored. Returns the GameView.
   */
  goToTrial(userId: string, gameId: string): Promise<GameView> {
    return this.guard.withTurnLock(
      userId,
      gameId,
      'INVESTIGATION',
      async ({ gameId: id }) =>
        this.prisma.$transaction(async (tx) => {
          // ENG-011: the only change is the phase.
          await tx.game.update({
            where: { id },
            data: { phase: 'RESOLUTION' },
          });
          return this.views.load(tx, id);
        }),
    );
  }
}
