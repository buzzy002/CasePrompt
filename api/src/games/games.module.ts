import { Module } from '@nestjs/common';
import { CasesModule } from '../cases/cases.module.js';
import { QuotaModule } from '../quota/quota.module.js';
import { GameStateRepository } from './game-state.repository.js';
import { GameViewRepository } from './game-view.repository.js';
import { GamesController } from './games.controller.js';
import { GamesService } from './games.service.js';
import { ResolutionService } from './resolution.service.js';
import { TurnGuardService } from './turn-guard.service.js';

/** Games and their turns (chapter 1, section 5.4). */
@Module({
  imports: [CasesModule, QuotaModule],
  controllers: [GamesController],
  providers: [
    GameStateRepository,
    GameViewRepository,
    GamesService,
    TurnGuardService,
    ResolutionService,
  ],
  exports: [GameStateRepository, GameViewRepository, TurnGuardService],
})
export class GamesModule {}
