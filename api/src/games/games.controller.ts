import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RateLimit } from '../auth/rate-limit.js';
import { emptyBody } from '../common/validation.pipe.js';
import type { AuthUser } from '../users/user.js';
import { GameIdPipe } from './game-id.pipe.js';
import { ResolutionService } from './resolution.service.js';
import type { GameView } from './mappers.js';

@Controller('games')
export class GamesController {
  constructor(private readonly resolution: ResolutionService) {}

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
