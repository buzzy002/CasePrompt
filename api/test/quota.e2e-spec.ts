// End-to-end tests of step A3: the monthly game quota (ENG-083, OPS-001 to
// OPS-004), on the real database. Each test creates its own users and case with
// unique ids and deletes only those rows: shared tables are never truncated.
import {
  type AppConfig,
  currentEnvironment,
  loadConfig,
} from '../src/config/config.js';
import { AppException } from '../src/common/errors.js';
import type { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { QuotaService, utcMonthBounds } from '../src/quota/quota.service.js';
import {
  createCase,
  createGame,
  createTestPrisma,
  createUser,
  deleteTestRows,
  emptyTestRows,
  type TestRows,
  type UserOverrides,
} from './factories/index.js';

const FREE_LIMIT = 2;
const PREMIUM_LIMIT = 3;

let config: AppConfig;
let prisma: PrismaClient;
let service: PrismaService;
let quota: QuotaService;
let rows: TestRows;
let caseId: string;

beforeAll(() => {
  // Low limits from the config module (section 0.1), so the tests stay short.
  const env = currentEnvironment();
  config = loadConfig({
    ...env,
    JWT_SECRET: env['JWT_SECRET']?.trim() || 'x'.repeat(32),
    AI_PROVIDER: env['AI_PROVIDER']?.trim() || 'fake',
    QUOTA_FREE_GAMES_PER_MONTH: String(FREE_LIMIT),
    QUOTA_PREMIUM_GAMES_PER_MONTH: String(PREMIUM_LIMIT),
  });
  prisma = createTestPrisma(config);
  service = new PrismaService(config);
  quota = new QuotaService(service, config);
});

afterAll(async () => {
  await service.$disconnect();
  await prisma.$disconnect();
});

beforeEach(async () => {
  rows = emptyTestRows();
  const kase = await createCase(prisma);
  rows.cases.push(kase.id);
  caseId = kase.id;
});

afterEach(async () => {
  await deleteTestRows(prisma, rows);
});

async function user(overrides?: UserOverrides) {
  const row = await createUser(prisma, overrides);
  rows.users.push(row.id);
  return row;
}

/** Starts a game through the quota, as POST /api/games will (step E4). */
function start(userId: string) {
  return quota.withQuota(userId, (tx: Prisma.TransactionClient) =>
    createGame(
      tx,
      { id: userId },
      { id: caseId },
      { constants: config.constants },
    ),
  );
}

async function gamesOf(userId: string) {
  return prisma.game.count({ where: { userId } });
}

async function expectQuotaExhausted(promise: Promise<unknown>) {
  const error: unknown = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AppException);
  expect((error as AppException).code).toBe('QUOTA_EXHAUSTED');
  expect((error as AppException).getStatus()).toBe(429);
}

describe('QuotaService.withQuota', () => {
  it('ENG-083, OPS-002: under the limit, the game is created and returned', async () => {
    const player = await user();
    const game = await start(player.id);
    expect(game.userId).toBe(player.id);
    expect(await gamesOf(player.id)).toBe(1);
  });

  it('ENG-083: at the limit, 429 QUOTA_EXHAUSTED and no game is created', async () => {
    const player = await user();
    for (let i = 0; i < FREE_LIMIT; i++) await start(player.id);
    const create = vi.fn();
    await expectQuotaExhausted(quota.withQuota(player.id, create));
    expect(create).not.toHaveBeenCalled();
    expect(await gamesOf(player.id)).toBe(FREE_LIMIT);
  });

  it('OPS-002: a PREMIUM player gets QUOTA_PREMIUM_GAMES_PER_MONTH', async () => {
    const player = await user({ plan: 'PREMIUM' });
    for (let i = 0; i < PREMIUM_LIMIT; i++) await start(player.id);
    await expectQuotaExhausted(start(player.id));
    expect(await gamesOf(player.id)).toBe(PREMIUM_LIMIT);
  });

  it('ENG-083, OPS-002: an administrator has no quota', async () => {
    const admin = await user({ role: 'ADMINISTRATOR' });
    for (let i = 0; i < PREMIUM_LIMIT + 1; i++) await start(admin.id);
    expect(await gamesOf(admin.id)).toBe(PREMIUM_LIMIT + 1);
  });

  it('OPS-001: games started before the current UTC month are not counted', async () => {
    const player = await user();
    const { start: monthStart } = utcMonthBounds(new Date());
    const lastMonth = new Date(monthStart.getTime() - 1);
    for (let i = 0; i < FREE_LIMIT; i++) {
      await createGame(
        prisma,
        player,
        { id: caseId },
        { startedAt: lastMonth },
      );
    }
    await start(player.id);
    expect(await gamesOf(player.id)).toBe(FREE_LIMIT + 1);
  });

  it('OPS-001: a game started at the first instant of the month counts', async () => {
    const player = await user();
    const { start: monthStart } = utcMonthBounds(new Date());
    for (let i = 0; i < FREE_LIMIT; i++) {
      await createGame(
        prisma,
        player,
        { id: caseId },
        { startedAt: monthStart },
      );
    }
    await expectQuotaExhausted(start(player.id));
  });

  it('OPS-001: finished games count, a replay is a new game', async () => {
    const player = await user();
    await createGame(
      prisma,
      player,
      { id: caseId },
      {
        phase: 'FINISHED',
        ending: 'convicted',
      },
    );
    await start(player.id);
    await expectQuotaExhausted(start(player.id));
  });

  it("OPS-001: only the user's own games count", async () => {
    const player = await user();
    const other = await user();
    for (let i = 0; i < FREE_LIMIT; i++) await start(other.id);
    await start(player.id);
    expect(await gamesOf(player.id)).toBe(1);
  });

  it('OPS-004: a plan change applies at once, to the current month', async () => {
    const player = await user();
    for (let i = 0; i < FREE_LIMIT; i++) await start(player.id);
    await expectQuotaExhausted(start(player.id));
    await prisma.user.update({
      where: { id: player.id },
      data: { plan: 'PREMIUM' },
    });
    await start(player.id);
    expect(await gamesOf(player.id)).toBe(FREE_LIMIT + 1);
    await prisma.user.update({
      where: { id: player.id },
      data: { plan: 'FREE' },
    });
    await expectQuotaExhausted(start(player.id));
  });

  it('OPS-003: two simultaneous starts on the last free slot, exactly one succeeds', async () => {
    const player = await user();
    for (let i = 0; i < FREE_LIMIT - 1; i++) await start(player.id);
    // Each start waits inside the transaction, after the check and before the
    // insert, so without the row lock both would count the same games and pass.
    const slowStart = () =>
      quota.withQuota(player.id, async (tx) => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return createGame(
          tx,
          player,
          { id: caseId },
          { constants: config.constants },
        );
      });
    const results = await Promise.allSettled([slowStart(), slowStart()]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const reason: unknown = (rejected[0] as PromiseRejectedResult).reason;
    expect((reason as AppException).code).toBe('QUOTA_EXHAUSTED');
    expect(await gamesOf(player.id)).toBe(FREE_LIMIT);
  });

  it('OPS-003: an error inside create rolls the game back, the slot stays free', async () => {
    const player = await user();
    for (let i = 0; i < FREE_LIMIT - 1; i++) await start(player.id);
    const failing = quota.withQuota(player.id, async (tx) => {
      await createGame(
        tx,
        player,
        { id: caseId },
        { constants: config.constants },
      );
      throw new Error('boom');
    });
    await expect(failing).rejects.toThrow('boom');
    expect(await gamesOf(player.id)).toBe(FREE_LIMIT - 1);
    await start(player.id);
  });

  it('API-002: a deleted account gives 401 UNAUTHENTICATED and creates nothing', async () => {
    const player = await user();
    await prisma.user.delete({ where: { id: player.id } });
    const create = vi.fn();
    const error: unknown = await quota
      .withQuota(player.id, create)
      .catch((e: unknown) => e);
    expect((error as AppException).code).toBe('UNAUTHENTICATED');
    expect(create).not.toHaveBeenCalled();
  });
});
