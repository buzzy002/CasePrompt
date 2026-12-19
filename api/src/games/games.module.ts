import { Module } from '@nestjs/common';
import { GameStateRepository } from './game-state.repository.js';
import { GameViewRepository } from './game-view.repository.js';
import { GamesController } from './games.controller.js';
import { ResolutionService } from './resolution.service.js';
import { TurnGuardService } from './turn-guard.service.js';

/** Games and their turns (chapter 1, section 5.4). */
@Module({
  controllers: [GamesController],
  providers: [
    GameStateRepository,
    GameViewRepository,
    TurnGuardService,
    ResolutionService,
  ],
  exports: [GameStateRepository, GameViewRepository, TurnGuardService],
})
export class GamesModule {}
