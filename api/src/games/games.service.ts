import { Injectable } from '@nestjs/common';
import { caseNotFound } from '../cases/case-id.pipe.js';
import { CasesRepository } from '../cases/cases.repository.js';
import { AppConfig } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { QuotaService } from '../quota/quota.service.js';
import { gameNotFound } from './game-id.pipe.js';
import { GameViewRepository } from './game-view.repository.js';
import { type GameSummary, type GameView, toGameSummary } from './mappers.js';

/** Start, list and resume games (section 1.5, 5.4). None of it calls the model. */
@Injectable()
export class GamesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly cases: CasesRepository,
    private readonly quota: QuotaService,
    private readonly views: GameViewRepository,
  ) {}

  /**
   * POST /api/games: start or replay a case (ENG-080, ENG-082). API-022, in order:
   * the case exists and is active (404, CASE-037), then the quota (429
   * QUOTA_EXHAUSTED, ENG-083), before anything is created. The quota check and
   * the creation are one transaction that locks the user's row (OPS-003).
   */
  async start(userId: string, caseId: string): Promise<GameView> {
    if ((await this.cases.findActive(caseId)) === null) {
      throw caseNotFound();
    }
    return this.quota.withQuota(userId, async (tx) => {
      // CASE-037: again, locked, since the case may have been retired or updated
      // by case:load since the first check.
      const kase = await this.cases.lockActive(caseId, tx);
      if (kase === null) {
        throw caseNotFound();
      }
      // ENG-010: INVESTIGATION, nothing done, owned or conditioned, actionsLeft
      // = the case's action_limit, resolutionTurnsLeft = RESOLUTION_TURN_LIMIT,
      // no unusable answer, no ending.
      const game = await tx.game.create({
        data: {
          userId,
          caseId: kase.id,
          phase: 'INVESTIGATION',
          actionsLeft: kase.actionLimit,
          resolutionTurnsLeft: this.config.constants.RESOLUTION_TURN_LIMIT,
          unusableAnswers: 0,
          endingId: null,
          finishedAt: null,
        },
        select: { id: true },
      });
      return this.views.load(tx, game.id);
    });
  }

  /** GET /api/games: the player's own games, newest first, whole list (API-032). */
  async list(userId: string): Promise<GameSummary[]> {
    const games = await this.prisma.game.findMany({
      where: { userId },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        phase: true,
        startedAt: true,
        finishedAt: true,
        case: { select: { id: true, title: true } },
        ending: { select: { outcome: true } },
      },
    });
    return games.map(toGameSummary);
  }

  /**
   * GET /api/games/:gameId: the GameView of one of the player's games, in any
   * phase (ENG-081), retired case included (CASE-037). Someone else's game, or an
   * unknown one, gives 404 NOT_FOUND (ENG-020, API-005). Never calls the model
   * (ENG-092).
   */
  async get(userId: string, gameId: string): Promise<GameView> {
    const owned = await this.prisma.game.findFirst({
      where: { id: gameId, userId },
      select: { id: true },
    });
    if (owned === null) {
      throw gameNotFound();
    }
    return this.views.load(this.prisma, owned.id);
  }
}
