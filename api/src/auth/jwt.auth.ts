import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import type { AuthUser } from '../users/user.js';

/**
 * API-002: reads `Authorization: Bearer <token>` on every request. A missing,
 * invalid or expired token gives 401 UNAUTHENTICATED.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super(); // verifies with the `accessToken` options of AuthModule
    registry.registerProvider(this);
  }

  // Runs once the signature and expiry are checked. API-002, OPS-004: the user is
  // read again from the database, so a changed role or plan applies at once, and
  // a deleted account (null) gives 401 UNAUTHENTICATED.
  validate({ sub }: JwtClaims): Promise<AuthUser | null> | null {
    return sub ? this.users.findById(sub) : null;
  }
}
