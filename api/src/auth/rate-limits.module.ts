import { Module } from '@nestjs/common';
import { DEFAULT_RATE_LIMITS, RATE_LIMITS } from './rate-limit.js';

/** Provides the limits of API-012; tests override RATE_LIMITS with lower ones. */
@Module({
  providers: [{ provide: RATE_LIMITS, useValue: DEFAULT_RATE_LIMITS }],
  exports: [RATE_LIMITS],
})
export class RateLimitsModule {}
