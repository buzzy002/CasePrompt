import { DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AdminModule } from './admin/admin.module.js';
import { AiModule } from './ai/ai.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CasesModule } from './cases/cases.module.js';
import { AllExceptionsFilter } from './common/http-exception.filter.js';
import { ValidationPipe } from './common/validation.pipe.js';
import { AppConfig } from './config/config.js';
import { ConfigModule } from './config/config.module.js';
import { GamesModule } from './games/games.module.js';
import { HealthModule } from './health/health.module.js';
import { ImagesModule } from './images/images.module.js';
import { PlansModule } from './plans/plans.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({})
export class AppModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        PrismaModule,
        AiModule,
        // API-002, SEC-007, API-012: authentication, authorization, rate limits.
        AuthModule,
        // Section 5.5: administrator routes.
        AdminModule,
        // Section 5.4: the active cases (CASE-037).
        CasesModule,
        // Chapter 1: games and turns.
        GamesModule,
        // Docker's health check and the deployment (OPS-034).
        HealthModule,
        // Section 5.6: the case images (API-040, API-041).
        ImagesModule,
        // Plans and the fake checkout (API-025, API-026).
        PlansModule,
      ],
      providers: [
        // API-010, API-011: one error shape for every response.
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        // API-003: every body, query and URL parameter is validated.
        { provide: APP_PIPE, useClass: ValidationPipe },
      ],
    };
  }
}
