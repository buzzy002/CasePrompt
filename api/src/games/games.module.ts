import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { CasesModule } from '../cases/cases.module.js';
import { QuotaModule } from '../quota/quota.module.js';
import { AiCallLogService } from './ai-call-log.service.js';
import { GameStateRepository } from './game-state.repository.js';
import { GameViewRepository } from './game-view.repository.js';
import { GamesController } from './games.controller.js';
import { GamesService } from './games.service.js';
import { InvestigationTurnService } from './investigation-turn.service.js';
import { ModelCallService } from './model-call.service.js';
import { ResolutionTurnService } from './resolution-turn.service.js';
import { ResolutionService } from './resolution.service.js';
import { TurnCommitService } from './turn-commit.service.js';
import { TurnGuardService } from './turn-guard.service.js';

/** Games and their turns (chapter 1, section 5.4). */
@Module({
  imports: [AiModule, CasesModule, QuotaModule],
  controllers: [GamesController],
  providers: [
    GameStateRepository,
    GameViewRepository,
    GamesService,
    TurnGuardService,
    ResolutionService,
    AiCallLogService,
    ModelCallService,
    TurnCommitService,
    InvestigationTurnService,
    ResolutionTurnService,
  ],
  exports: [
    GameStateRepository,
    GameViewRepository,
    TurnGuardService,
    AiCallLogService,
    ModelCallService,
  ],
})
export class GamesModule {}
