// Shared helpers of the test factories: the database handle they accept, the
// configuration they read (section 0.1), their error, and the cleanup of the rows
// a test created (shared tables are never truncated).
import { PrismaPg } from '@prisma/adapter-pg';
import {
  type AppConfig,
  type Constants,
  currentEnvironment,
  loadConfig,
} from '../../src/config/config.js';
import { Prisma, PrismaClient } from '../../src/generated/prisma/client.js';

/** A Prisma client, or the client of a running transaction. */
export type Db = PrismaClient | Prisma.TransactionClient;

/** Runs `fn` in a transaction, or in the caller's transaction when `db` is one. */
export async function inTransaction<T>(
  db: Db,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return '$transaction' in db ? db.$transaction(fn) : fn(db);
}

/**
 * Thrown when a factory is asked for a state the engine could never reach. Each
 * problem starts with the rule it breaks. Pass `{ unsafe: true }` to build such a
 * state on purpose, for tests of the engine's own checks.
 */
export class FactoryError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid test data: ${problems.join('; ')}`);
    this.name = 'FactoryError';
  }
}

/** Throws a FactoryError unless there is no problem or the caller asked for `unsafe`. */
export function refuseUnlessUnsafe(problems: string[], unsafe = false): void {
  if (problems.length > 0 && !unsafe) {
    throw new FactoryError(problems);
  }
}

/**
 * The configuration of the database tests (section 0.1). DATABASE_URL and the
 * constants come from the environment (api/.env, loaded by the e2e setup); the
 * other required settings get placeholders when unset, since tests do not use them.
 */
export function testConfig(): AppConfig {
  const env = currentEnvironment();
  return loadConfig({
    ...env,
    JWT_SECRET: env['JWT_SECRET']?.trim() || 'x'.repeat(32),
    AI_PROVIDER: env['AI_PROVIDER']?.trim() || 'fake',
  });
}

/**
 * The constants of section 0.1 with their defaults, read through the config module
 * without any environment: for unit tests, which have no database.
 */
export function defaultConstants(): Constants {
  return loadConfig({
    JWT_SECRET: 'x'.repeat(32),
    DATABASE_URL: 'postgresql://unused',
    AI_PROVIDER: 'fake',
  }).constants;
}

/** A Prisma client on the test database (DATABASE_URL, SEC-004). */
export function createTestPrisma(
  config: AppConfig = testConfig(),
): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: config.databaseUrl }),
  });
}

/** Rows created by one test, deleted by `deleteTestRows` after it. */
export interface TestRows {
  users: string[];
  cases: string[];
  aiCalls: string[];
}

export function emptyTestRows(): TestRows {
  return { users: [], cases: [], aiCalls: [] };
}

/**
 * Deletes only the rows a test created. Users first: their games and the rows
 * below them cascade (DATA-006), which releases the Restrict references to the
 * case content (DATA-007). Then the other games of the test's cases, then the cases.
 */
export async function deleteTestRows(db: PrismaClient, rows: TestRows) {
  await db.aiCall.deleteMany({ where: { id: { in: rows.aiCalls } } });
  await db.user.deleteMany({ where: { id: { in: rows.users } } });
  await db.game.deleteMany({ where: { caseId: { in: rows.cases } } });
  await db.ending.deleteMany({ where: { caseId: { in: rows.cases } } });
  await db.action.deleteMany({ where: { caseId: { in: rows.cases } } });
  await db.item.deleteMany({ where: { caseId: { in: rows.cases } } });
  await db.case.deleteMany({ where: { id: { in: rows.cases } } });
}
