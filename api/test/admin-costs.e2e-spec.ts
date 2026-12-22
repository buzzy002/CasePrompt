// End-to-end tests of step A6: the cost figures and the call log for administrators
// (section 5.5, OPS-013, OPS-020 to OPS-022, DATA-008, API-006, AI-051). The figures
// cover the whole table, so each test puts its calls in a far-future period of its
// own, and deletes only its rows: shared tables are never truncated.
import { randomInt, randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setUpApp } from '../src/app.setup.js';
import {
  DEFAULT_RATE_LIMITS,
  RATE_LIMITS,
  type RateLimit,
  type RateLimitGroup,
} from '../src/auth/rate-limit.js';
import type { AppConfig } from '../src/config/config.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  type AiCallOverrides,
  createAiCall,
  createCase,
  createGame,
  createTestPrisma,
  createUser,
  deleteTestRows,
  emptyTestRows,
  TEST_PASSWORD,
  type TestRows,
  testConfig,
  type UserOverrides,
} from './factories/index.js';

let config: AppConfig;
let prisma: PrismaClient;
let rows: TestRows;
let app: NestExpressApplication;

/** No rate limit is reached: these tests log in many times. */
const NO_LIMITS = Object.fromEntries(
  Object.keys(DEFAULT_RATE_LIMITS).map((group) => [
    group,
    { limit: 1000, ttl: 60_000 },
  ]),
) as Record<RateLimitGroup, RateLimit>;
const server = () => app.getHttpServer();

/** Euros equal US dollars here, so the expected sums are easy to read. */
const constants = { USD_TO_EUR_RATE: '1' };

beforeAll(async () => {
  config = testConfig();
  prisma = createTestPrisma(config);
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot(config)],
  })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .overrideProvider(RATE_LIMITS)
    .useValue(NO_LIMITS)
    .compile();
  app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  await setUpApp(app, config);
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(() => {
  rows = emptyTestRows();
});

afterEach(async () => {
  await deleteTestRows(prisma, rows);
});

async function user(overrides?: UserOverrides) {
  const row = await createUser(prisma, overrides);
  rows.users.push(row.id);
  return row;
}

async function signedIn(overrides?: UserOverrides) {
  const row = await user(overrides);
  const res = await request(server())
    .post('/api/auth/login')
    .send({ email: row.email, password: TEST_PASSWORD })
    .expect(200);
  return { user: row, token: res.body.accessToken as string };
}

const asAdmin = () => signedIn({ role: 'ADMINISTRATOR' });

async function aiCall(overrides: AiCallOverrides) {
  const row = await createAiCall(prisma, { constants, ...overrides });
  rows.aiCalls.push(row.id);
  return row;
}

function get(path: string, token?: string, query: object = {}) {
  const req = request(server()).get(path).query(query);
  return token === undefined
    ? req
    : req.set('Authorization', `Bearer ${token}`);
}

/** `day(n)` is the n-th day of a period no other test uses. */
function futurePeriod() {
  const start = Date.UTC(randomInt(2200, 9000), 0, 1 + randomInt(300));
  return (n: number) =>
    new Date(start + n * 86_400_000).toISOString().slice(0, 10);
}

const at = (day: string, time = '12:00:00.000') => new Date(`${day}T${time}Z`);

describe('A6 administrator costs and call log (e2e)', () => {
  describe('section 5.5: role checks', () => {
    it.each(['/api/admin/costs', '/api/admin/calls'])(
      'section 5.5, API-007: %s gives 401 without a token and 403 to a player, before the query is read',
      async (path) => {
        const { token } = await signedIn();
        const anonymous = await get(path).expect(401);
        expect(anonymous.body.code).toBe('UNAUTHENTICATED');
        const player = await get(path, token, { nope: '1' }).expect(403);
        expect(player.body.code).toBe('FORBIDDEN');
      },
    );
  });

  describe('GET /api/admin/costs', () => {
    it('OPS-020: by default, the last 30 days up to today (UTC)', async () => {
      const { token } = await asAdmin();
      const before = new Date().toISOString().slice(0, 10);
      const res = await get('/api/admin/costs', token).expect(200);
      const after = new Date().toISOString().slice(0, 10);
      expect(res.body.perDay).toHaveLength(30);
      expect([before, after]).toContain(res.body.perDay[29].date);
    });

    it.each([
      ['to before from', { from: '2026-12-02', to: '2026-12-01' }],
      ['367 days', { from: '2028-01-01', to: '2029-01-01' }],
      ['a day that does not exist', { from: '2026-02-30' }],
      ['an unknown parameter', { since: '2026-12-01' }],
    ])('OPS-020, API-003: %s gives 400 VALIDATION_FAILED', async (_, query) => {
      const { token } = await asAdmin();
      const res = await get('/api/admin/costs', token, query).expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(res.body.details).toHaveLength(1);
    });

    it('OPS-020: 366 days, and the first and last days of the calendar, are accepted', async () => {
      const { token } = await asAdmin();
      for (const [query, days] of [
        [{ from: '2028-01-01', to: '2028-12-31' }, 366],
        [{ from: '9999-12-31', to: '9999-12-31' }, 1],
        [{ to: '0001-01-02' }, 2],
      ] as const) {
        const res = await get('/api/admin/costs', token, query).expect(200);
        expect(res.body.perDay).toHaveLength(days);
      }
    });

    it('OPS-020 to OPS-022: whole UTC days, empty days, failed calls in, simulated calls out', async () => {
      const { user: admin, token } = await asAdmin();
      const player = await user();
      const day = futurePeriod();
      const call = (createdAt: Date, more: AiCallOverrides = {}) =>
        aiCall({ user: player, createdAt, ...more });
      // Just outside the range, on both sides.
      await call(at(day(0), '23:59:59.999'));
      await call(at(day(4), '00:00:00.000'));
      // The first and the last millisecond of the range.
      await call(at(day(1), '00:00:00.000'), { costUsd: '0.10000000' });
      await call(at(day(3), '23:59:59.999'), { costUsd: '0.20000000' });
      // A failure that cost tokens, and one without any answer (null costs).
      await call(at(day(3)), {
        failureKind: 'UNUSABLE',
        tokensIn: 7,
        tokensOut: 3,
        costUsd: '0.00000001',
      });
      await call(at(day(3)), { failureKind: 'TIMEOUT' });
      await aiCall({ user: admin, createdAt: at(day(2)), simulated: true });

      const res = await get('/api/admin/costs', token, {
        from: day(1),
        to: day(3),
      }).expect(200);

      expect(res.body).toEqual({
        totals: {
          calls: 4,
          failedCalls: 2,
          tokensIn: 247,
          tokensOut: 163,
          costEur: '0.30000001',
        },
        perDay: [
          {
            date: day(1),
            calls: 1,
            failedCalls: 0,
            tokensIn: 120,
            tokensOut: 80,
            costEur: '0.10000000',
          },
          {
            date: day(2),
            calls: 0,
            failedCalls: 0,
            tokensIn: 0,
            tokensOut: 0,
            costEur: '0.00000000',
          },
          {
            date: day(3),
            calls: 3,
            failedCalls: 2,
            tokensIn: 127,
            tokensOut: 83,
            costEur: '0.20000001',
          },
        ],
        // The administrator only has a simulated call: not in any figure.
        perPlayer: [
          {
            userId: player.id,
            email: player.email,
            plan: 'FREE',
            gamesStarted: 0,
            calls: 4,
            costEur: '0.30000001',
          },
        ],
      });
    });

    it('DATA-008: sums are exact (3 x 0.00000001)', async () => {
      const { token } = await asAdmin();
      const player = await user();
      const day = futurePeriod()(0);
      for (let i = 0; i < 3; i++) {
        await aiCall({
          user: player,
          createdAt: at(day),
          costUsd: '0.00000001',
        });
      }
      const res = await get('/api/admin/costs', token, {
        from: day,
        to: day,
      }).expect(200);
      expect(res.body.totals.costEur).toBe('0.00000003');
      expect(res.body.perDay[0].costEur).toBe('0.00000003');
      expect(res.body.perPlayer[0].costEur).toBe('0.00000003');
    });

    it('OPS-022: players most expensive first, their games of the range, deleted accounts in one entry', async () => {
      const { token } = await asAdmin();
      const day = futurePeriod();
      const kase = await createCase(prisma);
      rows.cases.push(kase.id);
      const cheap = await user();
      const costly = await user({ plan: 'PREMIUM' });
      const gone = [await user(), await user()];
      for (const startedAt of [
        at(day(0), '23:59:59.999'), // the day before the range
        at(day(1), '00:00:00.000'),
        at(day(2), '23:59:59.999'),
      ]) {
        await createGame(prisma, costly, kase, { startedAt });
      }
      await createGame(prisma, gone[0]!, kase, { startedAt: at(day(1)) });
      const call = (who: { id: string }, costUsd: string | null) =>
        aiCall({ user: who, createdAt: at(day(1)), costUsd });
      await call(cheap, null); // a null cost counts as 0
      await call(costly, '0.50000000');
      await call(gone[0]!, '0.10000000');
      await call(gone[1]!, '0.20000000');
      // DATA-006: the games go with the account, the calls stay without a user.
      await prisma.user.deleteMany({
        where: { id: { in: gone.map(({ id }) => id) } },
      });

      const res = await get('/api/admin/costs', token, {
        from: day(1),
        to: day(2),
      }).expect(200);

      expect(res.body.perPlayer).toEqual([
        {
          userId: costly.id,
          email: costly.email,
          plan: 'PREMIUM',
          gamesStarted: 2,
          calls: 1,
          costEur: '0.50000000',
        },
        {
          userId: null,
          email: null,
          plan: null,
          gamesStarted: 0,
          calls: 2,
          costEur: '0.30000000',
        },
        {
          userId: cheap.id,
          email: cheap.email,
          plan: 'FREE',
          gamesStarted: 0,
          calls: 1,
          costEur: '0.00000000',
        },
      ]);
    });
  });

  describe('GET /api/admin/calls', () => {
    it('OPS-013, API-006, AI-051: exactly the documented fields, newest first', async () => {
      const { user: admin, token } = await asAdmin();
      const player = await user();
      const day = futurePeriod();
      const kase = await createCase(prisma);
      rows.cases.push(kase.id);
      const game = await createGame(prisma, player, kase);
      const gone = await user();
      const orphan = await aiCall({ user: gone, createdAt: at(day(0)) });
      await prisma.user.delete({ where: { id: gone.id } });
      const simulated = await aiCall({
        user: admin,
        createdAt: at(day(1)),
        simulated: true,
        failureKind: 'TIMEOUT',
      });
      const real = await aiCall({
        game,
        createdAt: at(day(2)),
        costUsd: '0.0001161',
        durationMs: 1234,
        httpStatus: 200,
        model: 'some/model',
      });
      const top = await aiCall({ user: player, createdAt: at(day(3)) });

      const res = await get('/api/admin/calls', token, {
        cursor: top.id,
        limit: 3,
      }).expect(200);

      expect(res.body.rows).toEqual([
        {
          id: real.id,
          createdAt: `${day(2)}T12:00:00.000Z`,
          userEmail: player.email,
          gameId: game.id,
          phase: 'INVESTIGATION',
          model: 'some/model',
          tokensIn: 120,
          tokensOut: 80,
          costUsd: '0.00011610',
          costEur: '0.00011610',
          durationMs: 1234,
          success: true,
          failureKind: null,
          httpStatus: 200,
          simulated: false,
        },
        expect.objectContaining({
          id: simulated.id,
          userEmail: admin.email,
          gameId: null,
          tokensIn: null,
          tokensOut: null,
          costUsd: null,
          costEur: null,
          success: false,
          failureKind: 'TIMEOUT',
          simulated: true,
        }),
        expect.objectContaining({ id: orphan.id, userEmail: null }),
      ]);
    });

    it('OPS-013: three pages with equal createdAt, no row lost or repeated', async () => {
      const { token } = await asAdmin();
      const player = await user();
      const day = futurePeriod();
      const top = await aiCall({ user: player, createdAt: at(day(1)) });
      const ids: string[] = [];
      for (let i = 0; i < 5; i++) {
        ids.push((await aiCall({ user: player, createdAt: at(day(0)) })).id);
      }
      const expected = await prisma.aiCall.findMany({
        where: { id: { in: ids } },
        orderBy: { id: 'desc' },
        select: { id: true },
      });

      const seen: string[] = [];
      let cursor: string = top.id;
      for (const size of [2, 2, 1]) {
        const res = await get('/api/admin/calls', token, {
          cursor,
          limit: size,
        }).expect(200);
        const page = (res.body.rows as { id: string }[]).map(({ id }) => id);
        expect(page).toHaveLength(size);
        seen.push(...page);
        if (seen.length < 5) {
          expect(res.body.nextCursor).toBe(page.at(-1));
          cursor = res.body.nextCursor;
        }
      }
      expect(seen).toEqual(expected.map(({ id }) => id));
    });

    it('OPS-013: nextCursor is null on the last page, even a full one', async () => {
      const { token } = await asAdmin();
      const player = await user();
      // Older than every other call, so these two end the log.
      await aiCall({ user: player, createdAt: new Date('1980-01-01') });
      const last = await aiCall({
        user: player,
        createdAt: new Date('1979-01-01'),
      });
      const first = await aiCall({
        user: player,
        createdAt: new Date('1981-01-01'),
      });
      const res = await get('/api/admin/calls', token, {
        cursor: first.id,
        limit: 2,
      }).expect(200);
      expect(res.body.rows).toHaveLength(2);
      expect(res.body.rows[1].id).toBe(last.id);
      expect(res.body.nextCursor).toBeNull();
    });

    it.each([
      ['an unknown cursor', { cursor: randomUUID() }],
      ['a malformed cursor', { cursor: 'abc' }],
      ['limit 0', { limit: 0 }],
      ['limit 101', { limit: 101 }],
      ['an unknown parameter', { page: 2 }],
    ])('OPS-013, API-003: %s gives 400 VALIDATION_FAILED', async (_, query) => {
      const { token } = await asAdmin();
      const res = await get('/api/admin/calls', token, query).expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    });
  });
});
