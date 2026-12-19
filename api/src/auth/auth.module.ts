import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppConfig } from '../config/config.js';
import { UsersModule } from '../users/users.module.js';
import { AdminPolicy } from './admin.policy.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuth } from './jwt.auth.js';
import { RateLimitsModule } from './rate-limits.module.js';
import { RATE_LIMITS, type RateLimit, throttlerOptions } from './rate-limit.js';
import type { RateLimitGroup } from './rate-limit.js';

/** SEC-006: access tokens last at most one day. */
export const ACCESS_TOKEN_TTL = '1d';

@Module({
  imports: [
    UsersModule,
    // Authentication before authorization: its global guard sets the user that
    // the policies read. Every route then needs a valid token unless it is
    // marked @Public() (API-002).
    AuthenticationModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        accessToken: {
          key: config.jwtSecret,
          issuer: 'caseprompt',
          audience: 'caseprompt-api',
          ttl: ACCESS_TOKEN_TTL,
        },
        // SEC-006: no refresh tokens; when a token expires, the player logs in
        // again. Nothing is stored for tokens.
        refreshToken: false,
      }),
    }),
    // SEC-007: denies by default. Every route declares @Public(),
    // @Can.Anyone() or @Can(Policy, 'ability'); an undeclared route is refused.
    AuthorizationModule.forRoot({ policies: [AdminPolicy] }),
    // API-012: counters in memory, one named throttler per group.
    ThrottlerModule.forRootAsync({
      imports: [RateLimitsModule],
      inject: [RATE_LIMITS],
      useFactory: (limits: Record<RateLimitGroup, RateLimit>) =>
        throttlerOptions(limits),
    }),
  ],
  controllers: [AuthController],
  providers: [CredentialsService, JwtAuth],
})
export class AuthModule {}
