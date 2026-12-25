import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RateLimit } from '../auth/rate-limit.js';
import { emptyBody } from '../common/validation.pipe.js';
import type { AuthUser } from '../users/user.js';
import { GameIdPipe } from './game-id.pipe.js';
import { type StartGameBody, startGameSchema } from './games.schemas.js';
import { GamesService } from './games.service.js';
import { InvestigationTurnService } from './investigation-turn.service.js';
import type { GameSummary, GameView, TurnResult } from './mappers.js';
import { ResolutionTurnService } from './resolution-turn.service.js';
import { ResolutionService } from './resolution.service.js';
import { type TurnBody, TurnBodyPipe } from './turn-body.pipe.js';

@Controller('games')
export class GamesController {
  constructor(
    private readonly games: GamesService,
    private readonly resolution: ResolutionService,
    private readonly investigation: InvestigationTurnService,
    private readonly trial: ResolutionTurnService,
  ) {}

  /**
   * POST /api/games { caseId } (5.4): start or replay a case (ENG-080, ENG-082).
   * Checks in the order of API-007 and API-022: authentication, rate limit (10
   * per minute, API-012), body shape (400), the case exists and is active (404,
   * CASE-037), the quota (429 QUOTA_EXHAUSTED, ENG-083). 201 GameView.
   */
  @Can.Anyone()
  @RateLimit('games')
  @Post()
  start(
    @CurrentUser() user: AuthUser,
    @Body({ schema: startGameSchema }) body: StartGameBody,
  ): Promise<GameView> {
    return this.games.start(user.id, body.caseId);
  }

  /** GET /api/games (5.4): 200 GameSummary[], the caller's games, newest first (API-032). */
  @Can.Anyone()
  @Get()
  list(@CurrentUser() user: AuthUser): Promise<GameSummary[]> {
    return this.games.list(user.id);
  }

  /**
   * GET /api/games/:gameId (5.4, ENG-081): 200 GameView. A malformed, unknown or
   * foreign id gives 404 NOT_FOUND (API-005, ENG-020). No model call (ENG-092).
   */
  @Can.Anyone()
  @Get(':gameId')
  get(
    @CurrentUser() user: AuthUser,
    @Param('gameId', GameIdPipe) gameId: string,
  ): Promise<GameView> {
    return this.games.get(user.id, gameId);
  }

  /**
   * POST /api/games/:gameId/investigation/turns (API-023): body `{ text }` only
   * (ENG-000). Checks in the order of API-007 and 1.3: authentication, rate limit
   * (turn group, API-012), shape (a bad text is 400 before ownership, ENG-021; a
   * malformed id is 404, API-005), then ownership, lock, finished, phase, blocked.
   * 200 TurnResult.
   */
  @Can.Anyone()
  @RateLimit('turns')
  @Post(':gameId/investigation/turns')
  @HttpCode(200)
  playInvestigationTurn(
    @CurrentUser() user: AuthUser,
    @Param('gameId', GameIdPipe) gameId: string,
    @Body(TurnBodyPipe) body: TurnBody,
  ): Promise<TurnResult> {
    return this.investigation.play(user.id, gameId, body.text);
  }

  /**
   * POST /api/games/:gameId/resolution/turns (API-023): body `{ text }` only
   * (ENG-000). The same checks in the same order as an investigation turn
   * (ENG-070). 200 TurnResult, with `ending` set when the game finished (ENG-077).
   */
  @Can.Anyone()
  @RateLimit('turns')
  @Post(':gameId/resolution/turns')
  @HttpCode(200)
  playResolutionTurn(
    @CurrentUser() user: AuthUser,
    @Param('gameId', GameIdPipe) gameId: string,
    @Body(TurnBodyPipe) body: TurnBody,
  ): Promise<TurnResult> {
    return this.trial.play(user.id, gameId, body.text);
  }

  /**
   * POST /api/games/:gameId/resolution, "Go to trial" (ENG-015, API-024): no
   * body, no model call. Checks in the order of API-007 and 1.3: authentication,
   * rate limit (turn group, API-012), shape (a malformed id is 404, API-005),
   * then ownership, lock, finished, phase, blocked. 200 GameView.
   */
  @Can.Anyone()
  @RateLimit('turns')
  @Post(':gameId/resolution')
  @HttpCode(200)
  goToTrial(
    @CurrentUser() user: AuthUser,
    @Param('gameId', GameIdPipe) gameId: string,
    @Body({ schema: emptyBody }) _body: unknown,
  ): Promise<GameView> {
    return this.resolution.goToTrial(user.id, gameId);
  }
}
