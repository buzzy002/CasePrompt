// Test factory of User (section 4.2).
import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import type {
  AiFailureKind,
  Plan,
  Role,
} from '../../src/generated/prisma/enums.js';
import type { User } from '../../src/generated/prisma/client.js';
import { type Db, refuseUnlessUnsafe } from './db.js';

/**
 * A real PasswordHasher (SEC-005) with a cheap cost, so tests stay fast. Tests
 * only: the seed and the application keep the library's default cost.
 */
const testHasher = new PasswordHasher({ logN: 10 });

/** The password of every user this factory creates, unless overridden. */
export const TEST_PASSWORD = 'test-password-123';

export interface UserOverrides {
  /** Default: a unique `test-<uuid>@test.local`. Stored trimmed and lowercased. */
  email?: string;
  /** Default: TEST_PASSWORD. Never trimmed (section 0). */
  password?: string;
  role?: Role;
  plan?: Plan;
  /** DATA-023: only for an ADMINISTRATOR, unless `unsafe`. */
  simulatedFailure?: AiFailureKind | null;
  /** Allows a state the application never writes, for tests of its own checks. */
  unsafe?: boolean;
}

export async function createUser(
  db: Db,
  overrides: UserOverrides = {},
): Promise<User> {
  const role = overrides.role ?? 'PLAYER';
  const simulatedFailure = overrides.simulatedFailure ?? null;
  refuseUnlessUnsafe(
    simulatedFailure !== null && role !== 'ADMINISTRATOR'
      ? [`DATA-023: a ${role} cannot have a simulated failure`]
      : [],
    overrides.unsafe,
  );
  return db.user.create({
    data: {
      email: (overrides.email ?? `test-${randomUUID()}@test.local`)
        .trim()
        .toLowerCase(),
      passwordHash: await testHasher.hash(overrides.password ?? TEST_PASSWORD),
      role,
      plan: overrides.plan ?? 'FREE',
      simulatedFailure,
    },
  });
}
