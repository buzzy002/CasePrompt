import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuth } from './jwt.auth.js';

@Module({
  imports: [
    UsersModule,
    // Counts attempts per IP address, in memory: the limits are set on each
    // route of AuthController with @Throttle. A restart resets the counters.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 5 }],
      errorMessage: 'Trop de tentatives. Réessayez dans quelques minutes.',
    }),
  ],
  controllers: [AuthController],
  // PasswordHasher and TokenService come from AuthenticationModule (AppModule).
  providers: [CredentialsService, JwtAuth],
})
export class AuthModule {}
