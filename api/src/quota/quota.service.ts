import { Injectable } from '@nestjs/common';
import { AppException } from '../common/errors.js';
import { AppConfig } from '../config/config.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { Plan, Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The first instant of the UTC calendar month of `now`, and of the next one (OPS-001). */
export function utcMonthBounds(now: Date): { start: Date; end: Date } {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  return {
    start: new Date(Date.UTC(year, month, 1)),
    end: new Date(Date.UTC(year, month + 1, 1)),
  };
}

/**
 * The monthly limit of a user (OPS-002), from the config module (section 0.1).
 * null: no limit, for administrators (ENG-083).
 */
export function monthlyLimit(
  user: { role: Role; plan: Plan },
  constants: Pick<
    AppConfig['constants'],
    'QUOTA_FREE_GAMES_PER_MONTH' | 'QUOTA_PREMIUM_GAMES_PER_MONTH'
  >,
): number | null {
  if (user.role === 'ADMINISTRATOR') return null;
  return user.plan === 'PREMIUM'
    ? constants.QUOTA_PREMIUM_GAMES_PER_MONTH
    : constants.QUOTA_FREE_GAMES_PER_MONTH;
}

/** The monthly game quota (ENG-083, OPS-001 to OPS-004). */
@Injectable()
export class QuotaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /**
   * Runs `create` only if the user may start one more game this month, in ONE
   * transaction that first locks the user's row (OPS-003), so two simultaneous
   * starts cannot both take the last free slot. `create` gets that transaction and
   * must create the game in it. The role and plan are read inside the transaction,
   * after the lock, so a plan change applies at once (OPS-004).
   *
   * Throws 429 QUOTA_EXHAUSTED when the quota is used up: nothing is created
   * (ENG-083). Throws 401 UNAUTHENTICATED when the account no longer exists
   * (API-002).
   */
  withQuota<T>(
    userId: string,
    create: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      // OPS-003: SELECT ... FOR UPDATE on the user's row, before counting.
      const users = await tx.$queryRaw<{ role: Role; plan: Plan }[]>`
        SELECT "role", "plan" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const user = users[0];
      if (user === undefined) {
        throw new AppException(
          'UNAUTHENTICATED',
          'Your session is no longer valid. Please sign in again.',
        );
      }

      const limit = monthlyLimit(user, this.config.constants);
      if (limit !== null) {
        // OPS-001, OPS-003: the user's games started in the current UTC month.
        const { start, end } = utcMonthBounds(new Date());
        const used = await tx.game.count({
          where: { userId, startedAt: { gte: start, lt: end } },
        });
        if (used >= limit) {
          throw new AppException(
            'QUOTA_EXHAUSTED',
            'You have used all your games for this month.',
          );
        }
      }

      return create(tx);
    });
  }
}
