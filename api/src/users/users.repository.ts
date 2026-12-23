import { Injectable } from '@nestjs/common';
import { AppException } from '../common/errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from './user.js';

/** The columns the app may see: never the password hash (API-004). */
const USER_FIELDS = {
  id: true,
  email: true,
  role: true,
  plan: true,
  simulatedFailure: true,
} as const satisfies Prisma.UserSelect;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** API-002: the user of a token, or null when the account no longer exists. */
  findById(id: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({ where: { id }, select: USER_FIELDS });
  }

  /** For login only: the user and the stored hash, or null for an unknown email. */
  async findCredentials(
    email: string,
  ): Promise<{ user: AuthUser; passwordHash: string } | null> {
    const found = await this.prisma.user.findUnique({
      where: { email },
      select: { ...USER_FIELDS, passwordHash: true },
    });
    if (found === null) return null;
    const { passwordHash, ...user } = found;
    return { user, passwordHash };
  }

  /** The stored hash of an existing account, for the password check of API-021. */
  async findPasswordHash(id: string): Promise<string | null> {
    const found = await this.prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    return found?.passwordHash ?? null;
  }

  /** Creates a PLAYER on the FREE plan: role and plan never come from the request. */
  async create(email: string, passwordHash: string): Promise<AuthUser> {
    try {
      return await this.prisma.user.create({
        data: { email, passwordHash },
        select: USER_FIELDS,
      });
    } catch (error) {
      // P2002: the unique index on email, also when two sign-ups race.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new AppException(
          'EMAIL_TAKEN',
          'An account already exists with this email.',
        );
      }
      throw error;
    }
  }

  /**
   * OPS-006: moves a FREE user to PREMIUM, in one conditional update, so two
   * simultaneous checkouts cannot both succeed. Returns the updated user, or null
   * when the user was not on FREE (or no longer exists).
   */
  async upgradeFromFree(id: string): Promise<AuthUser | null> {
    const { count } = await this.prisma.user.updateMany({
      where: { id, plan: 'FREE' },
      data: { plan: 'PREMIUM' },
    });
    if (count === 0) return null;
    return this.findById(id);
  }

  /**
   * DATA-006: deletes the user; the database cascades to their games, turns,
   * conditions, GameAction and GameItem rows, and sets userId and gameId to null
   * in their call log rows. Deleting an account that is already gone is a no-op.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.user.deleteMany({ where: { id } });
  }
}
