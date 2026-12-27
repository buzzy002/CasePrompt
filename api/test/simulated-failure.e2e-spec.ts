// End-to-end tests of step E10: the simulated failure in turns (AI-063, ENG-042,
// OPS-010, DATA-022), on both turn routes. Each test creates its own users and case
// with unique ids and deletes only those rows: shared tables are never truncated.
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AiUnusableAnswerError } from '../src/ai/ai.errors.js';
import { AiProvider } from '../src/ai/ai.provider.js';
import { FAKE_MODEL, FakeProvider } from '../src/ai/fake.provider.js';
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
  assertGameInvariants,
  createCase,
  createGame,
  createTestPrisma,
  createUser,
  type CreatedCase,
  deleteTestRows,
  emptyTestRows,
  type GameOverrides,
  TEST_PASSWORD,
  type TestRows,
  testConfig,
  type UserOverrides,
} from './factories/index.js';

let config: AppConfig;
let prisma: PrismaClient;
let rows: TestRows;
let kase: CreatedCase;
let app: NestExpressApplication;
let fake: FakeProvider;
const server = () => app.getHttpServer();

/** No rate limit is reached: these tests log in and play many times. */
const NO_LIMITS = Object.fromEntries(
  Object.keys(DEFAULT_RATE_LIMITS).map((group) => [
    group,
    { limit: 1000, ttl: 60_000 },
  ]),
) as Record<RateLimitGroup, RateLimit>;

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
  fake = app.get(AiProvider) as FakeProvider;
  expect(fake).toBeInstanceOf(FakeProvider); // AI_PROVIDER=fake (AI-060)
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  rows = emptyTestRows();
  kase = await createCase(prisma);
  rows.cases.push(kase.id);
});

afterEach(async () => {
  vi.restoreAllMocks();
  // The call log keeps its rows when a user is deleted (SetNull): delete them first.
  const calls = await prisma.aiCall.findMany({
    where: { userId: { in: rows.users } },
    select: { id: true },
  });
  rows.aiCalls.push(...calls.map((call) => call.id));
  await deleteTestRows(prisma, rows);
});

async function signedIn(overrides: UserOverrides = {}) {
  const user = await createUser(prisma, overrides);
  rows.users.push(user.id);
  const res = await request(server())
    .post('/api/auth/login')
    .send({ email: user.email, password: TEST_PASSWORD })
    .expect(200);
  return { user, token: res.body.accessToken as string };
}

type TurnPhase = 'INVESTIGATION' | 'RESOLUTION';

function game(
  user: { id: string },
  phase: TurnPhase,
  overrides: GameOverrides = {},
) {
  return createGame(prisma, user, kase, { phase, ...overrides });
}

function play(token: string, gameId: string, phase: TurnPhase) {
  return request(server())
    .post(`/api/games/${gameId}/${phase.toLowerCase()}/turns`)
    .set('Authorization', `Bearer ${token}`)
    .send({ text: 'I look around.' });
}

/** The switch of the admin dashboard (API-031). */
function simulate(token: string, kind: string | null) {
  return request(server())
    .put('/api/admin/simulated-failure')
    .set('Authorization', `Bearer ${token}`)
    .send({ kind })
    .expect(200);
}

function callsOf(gameId: string) {
  return prisma.aiCall.findMany({
    where: { gameId },
    orderBy: { createdAt: 'asc' },
  });
}

/** The whole stored game: a simulated failure changes nothing at all. */
function snapshot(gameId: string) {
  return prisma.game.findUniqueOrThrow({
    where: { id: gameId },
    include: {
      done: true,
      items: true,
      conditions: { orderBy: { position: 'asc' } },
      turns: true,
    },
  });
}

/** The table of 3.4. */
const FAILURES = [
  { kind: 'TIMEOUT', status: 504, code: 'AI_TIMEOUT' },
  { kind: 'UNAVAILABLE', status: 503, code: 'AI_UNAVAILABLE' },
  { kind: 'CREDIT_EXHAUSTED', status: 503, code: 'AI_CREDIT_EXHAUSTED' },
  { kind: 'UNUSABLE', status: 502, code: 'AI_UNUSABLE' },
] as const;

const PHASES = ['INVESTIGATION', 'RESOLUTION'] as const;

describe('E10 simulated failure (e2e)', () => {
  for (const phase of PHASES) {
    for (const { kind, status, code } of FAILURES) {
      it(`AI-063, ENG-040, ENG-042, DATA-022: ${kind} in the ${phase} gives ${status} ${code} without a model call, changes nothing and logs one simulated row`, async () => {
        const { user, token } = await signedIn({
          role: 'ADMINISTRATOR',
          simulatedFailure: kind,
        });
        const g = await game(user, phase, {
          done: ['search_drawer'],
          conditions: ['The lamp is on.'],
          unusableAnswers: 2,
        });
        const before = await snapshot(g.id);
        const call = vi.spyOn(fake, 'call');

        const res = await play(token, g.id, phase).expect(status);

        // API-010: the same body as a real failure.
        expect(res.body).toEqual({
          statusCode: status,
          code,
          message: expect.any(String),
        });
        expect(call).not.toHaveBeenCalled();
        // unusableAnswers (ENG-042) and the released lock (DATA-009) included.
        expect(await snapshot(g.id)).toEqual(before);
        await assertGameInvariants(prisma, g.id);

        const calls = await callsOf(g.id);
        expect(calls).toHaveLength(1); // OPS-010
        expect(calls[0]).toMatchObject({
          userId: user.id,
          phase,
          model: FAKE_MODEL,
          tokensIn: null,
          tokensOut: null,
          costUsd: null,
          costEur: null,
          success: false,
          failureKind: kind,
          httpStatus: null,
          simulated: true,
        });
        // Returns at once: a simulated timeout does not wait for AI_TIMEOUT_MS.
        expect(calls[0].durationMs).toBeGreaterThanOrEqual(0);
        expect(calls[0].durationMs).toBeLessThan(
          config.constants.AI_TIMEOUT_MS,
        );
      });
    }
  }

  it("AI-063: another player's game and another administrator's game are not affected", async () => {
    await signedIn({ role: 'ADMINISTRATOR', simulatedFailure: 'UNAVAILABLE' });
    for (const role of ['PLAYER', 'ADMINISTRATOR'] as const) {
      const other = await signedIn({ role });
      for (const phase of PHASES) {
        const g = await game(other.user, phase);
        await play(other.token, g.id, phase).expect(200);
        expect(await callsOf(g.id)).toMatchObject([
          { success: true, failureKind: null, simulated: false },
        ]);
      }
    }
  });

  it('AI-063, API-031: it stays on until it is switched off, then the same game goes on', async () => {
    const { user, token } = await signedIn({ role: 'ADMINISTRATOR' });
    const g = await game(user, 'INVESTIGATION');

    await play(token, g.id, 'INVESTIGATION').expect(200);
    await simulate(token, 'TIMEOUT');
    await play(token, g.id, 'INVESTIGATION').expect(504);
    await play(token, g.id, 'INVESTIGATION').expect(504);
    await simulate(token, 'CREDIT_EXHAUSTED');
    await play(token, g.id, 'INVESTIGATION').expect(503);
    await simulate(token, null);
    const res = await play(token, g.id, 'INVESTIGATION').expect(200);

    // ENG-040, ENG-055: the failed turns were not stored.
    expect(res.body.turn.number).toBe(2);
    expect((await callsOf(g.id)).map((call) => call.simulated)).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it('AI-063, ENG-042, ENG-043: simulated unusable answers never block the game, a real one still does', async () => {
    const { user, token } = await signedIn({
      role: 'ADMINISTRATOR',
      simulatedFailure: 'UNUSABLE',
    });
    const max = config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME;
    for (const phase of PHASES) {
      await simulate(token, 'UNUSABLE');
      const g = await game(user, phase, { unusableAnswers: max - 1 });
      for (let i = 0; i < 2; i++) {
        const res = await play(token, g.id, phase).expect(502);
        expect(res.body.code).toBe('AI_UNUSABLE');
      }
      expect((await snapshot(g.id)).unusableAnswers).toBe(max - 1);

      await simulate(token, null);
      fake.queue(
        new AiUnusableAnswerError({
          model: FAKE_MODEL,
          tokensIn: 0,
          tokensOut: 0,
          costUsd: 0,
          durationMs: 0,
        }),
      );
      const res = await play(token, g.id, phase).expect(409);
      expect(res.body.code).toBe('GAME_BLOCKED');
    }
  });

  it('DATA-023, AI-063: a value left on a user who is not an ADMINISTRATOR has no effect', async () => {
    const { user, token } = await signedIn({
      simulatedFailure: 'TIMEOUT',
      unsafe: true,
    });
    const g = await game(user, 'INVESTIGATION');
    await play(token, g.id, 'INVESTIGATION').expect(200);
    expect(await callsOf(g.id)).toMatchObject([{ simulated: false }]);
  });

  it('AI-063: "Go to trial" makes no model call, so it is not affected', async () => {
    const { user, token } = await signedIn({
      role: 'ADMINISTRATOR',
      simulatedFailure: 'UNAVAILABLE',
    });
    const g = await game(user, 'INVESTIGATION');
    await request(server())
      .post(`/api/games/${g.id}/resolution`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect((await snapshot(g.id)).phase).toBe('RESOLUTION');
    expect(await callsOf(g.id)).toEqual([]);
  });

  it('OPS-012, ENG-014, ENG-043: the checks of 1.3 come first, and leave no row', async () => {
    const { user, token } = await signedIn({
      role: 'ADMINISTRATOR',
      simulatedFailure: 'TIMEOUT',
    });
    const trial = await game(user, 'RESOLUTION');
    const wrong = await play(token, trial.id, 'INVESTIGATION').expect(409);
    expect(wrong.body.code).toBe('WRONG_PHASE');

    const blocked = await game(user, 'INVESTIGATION', {
      unusableAnswers: config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME,
    });
    const res = await play(token, blocked.id, 'INVESTIGATION').expect(409);
    expect(res.body.code).toBe('GAME_BLOCKED');

    expect(await callsOf(trial.id)).toEqual([]);
    expect(await callsOf(blocked.id)).toEqual([]);
  });
});
