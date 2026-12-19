import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import type { AuthUser } from '../users/user.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    // SEC-005: the library's default (slow) hash, never a fast one.
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /** API-020: a new PLAYER account; the password is stored only as a hash (SEC-005). */
  async register(email: string, password: string): Promise<AuthUser> {
    return this.users.create(email, await this.passwordHasher.hash(password));
  }

  /** The user, or null for an unknown email or a wrong password (API-020). */
  async verify(email: string, password: string): Promise<AuthUser | null> {
    const found = await this.users.findCredentials(email);
    // SEC-005: called even for an unknown email, against a dummy hash, so the
    // response time does not reveal which emails have an account.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    return valid && found !== null ? found.user : null;
  }

  /** API-021: whether `password` is the current password of this account. */
  async checkPassword(userId: string, password: string): Promise<boolean> {
    const passwordHash = await this.users.findPasswordHash(userId);
    return this.passwordHasher.verify(password, passwordHash);
  }
}
