import { Injectable } from '@nestjs/common';
import { AppException } from '../common/errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { AiFailureKind, Plan, Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { userNotFound } from './user-id.pipe.js';

/** The user shape of section 5.5: never `passwordHash`. */
export interface AdminUserView {
  id: string;
  email: string;
  role: Role;
  plan: Plan;
  createdAt: string;
}

/** The only columns read: `passwordHash` is never selected (section 5.5). */
const ADMIN_USER_FIELDS = {
  id: true,
  email: true,
  role: true,
  plan: true,
  createdAt: true,
} as const satisfies Prisma.UserSelect;

/** API-004: the explicit mapping; dates as ISO 8601 strings in UTC (API-006). */
export function toAdminUserView(row: {
  id: string;
  email: string;
  role: Role;
  plan: Plan;
  createdAt: Date;
}): AdminUserView {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    plan: row.plan,
    createdAt: row.createdAt.toISOString(),
  };
}

/** The administrator user routes (section 5.5, API-030 to API-032). */
@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** API-032: the whole list, without pagination, oldest account first. */
  async list(): Promise<AdminUserView[]> {
    const users = await this.prisma.user.findMany({
      select: ADMIN_USER_FIELDS,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return users.map(toAdminUserView);
  }

  /**
   * API-030: changes the plan only. It applies at once, to the current month
   * (OPS-004): the quota and the guard read the plan from the database on every
   * request (API-002). An unknown id gives 404 NOT_FOUND (API-005).
   */
  async changePlan(userId: string, plan: Plan): Promise<AdminUserView> {
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId },
      data: { plan },
    });
    if (count === 0) {
      throw userNotFound();
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: ADMIN_USER_FIELDS,
    });
    if (user === null) {
      // Deleted between the two queries.
      throw userNotFound();
    }
    return toAdminUserView(user);
  }

  /**
   * API-031, AI-063: sets the CALLER's own simulated failure, never anyone
   * else's. Only while the caller is still an ADMINISTRATOR (DATA-023): if the
   * role changed since the request was authorized, 403 FORBIDDEN.
   */
  async setOwnSimulatedFailure(
    callerId: string,
    kind: AiFailureKind | null,
  ): Promise<{ kind: AiFailureKind | null }> {
    const { count } = await this.prisma.user.updateMany({
      where: { id: callerId, role: 'ADMINISTRATOR' },
      data: { simulatedFailure: kind },
    });
    if (count === 0) {
      throw new AppException(
        'FORBIDDEN',
        'This role is not allowed to do this.',
      );
    }
    return { kind };
  }
}
