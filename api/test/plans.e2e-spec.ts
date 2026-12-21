// End-to-end tests of step A4: the plans and the fake checkout (API-025, API-026,
// API-012, OPS-005 to OPS-007). Each test creates its own users with unique ids
// and deletes only those rows: shared tables are never truncated.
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
import {
  type AppConfig,
  currentEnvironment,
  loadConfig,
} from '../src/config/config.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { QuotaService } from '../src/quota/quota.service.js';
import {
  createCase,
  createGame,
  createTestPrisma,
  createUser,
  deleteTestRows,
  emptyTestRows,
  TEST_PASSWORD,
  type TestRows,
  type UserOverrides,
} from './factories/index.js';

const FREE_LIMIT = 1;
const PREMIUM_LIMIT = 2;

let config: AppConfig;
let prisma: PrismaClient;
let rows: TestRows;

/** No limit is reached, unless a test asks for lower limits. */
const NO_LIMITS = Object.fromEntries(
  Object.keys(DEFAULT_RATE_LIMITS).map((group) => [
    group,
    { limit: 1000, ttl: 60_000 },
  ]),
) as Record<RateLimitGroup, RateLimit>;

async function createApp(
  limits: Record<RateLimitGroup, RateLimit> = NO_LIMITS,
): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot(config)],
  })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .overrideProvider(RATE_LIMITS)
    .useValue(limits)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  await setUpApp(app, config);
  return app;
}

beforeAll(() => {
  // Values of section 0.1 set apart from their defaults, to show that the plans
  // and the checkout read them from the config module (API-025).
  const env = currentEnvironment();
  config = loadConfig({
    ...env,
    JWT_SECRET: env['JWT_SECRET']?.trim() || 'x'.repeat(32),
    AI_PROVIDER: env['AI_PROVIDER']?.trim() || 'fake',
    PLAN_FREE_NAME: 'Intern',
    PLAN_PREMIUM_NAME: 'Chief Inspector',
    PLAN_PREMIUM_PRICE: '7.5',
    PLAN_CURRENCY: 'CHF',
    QUOTA_FREE_GAMES_PER_MONTH: String(FREE_LIMIT),
    QUOTA_PREMIUM_GAMES_PER_MONTH: String(PREMIUM_LIMIT),
    DISCOUNT_CODES: ' School2026 , ,DEMO-CODE ',
  });
  prisma = createTestPrisma(config);
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(() => {
  rows = emptyTestRows();
});

afterEach(async () => {
  await deleteTestRows(prisma, rows);
});

async function player(overrides?: UserOverrides) {
  const row = await createUser(prisma, overrides);
  rows.users.push(row.id);
  return row;
}

function planOf(userId: string) {
  return prisma.user
    .findUniqueOrThrow({ where: { id: userId } })
    .then((u) => u.plan);
}

describe('A4 plans and checkout (e2e)', () => {
  let app: NestExpressApplication;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  async function signedIn(overrides?: UserOverrides) {
    const user = await player(overrides);
    const res = await request(server())
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    return { user, token: res.body.accessToken as string };
  }

  function post(path: string, token: string, body: unknown) {
    return request(server())
      .post(path)
      .set('Authorization', `Bearer ${token}`)
      .send(body as object);
  }

  describe('GET /api/plans', () => {
    it('API-025, API-055: public, two PlanView with every value from the config overrides', async () => {
      const res = await request(server()).get('/api/plans').expect(200);
      expect(res.body).toEqual([
        {
          plan: 'FREE',
          name: 'Intern',
          gamesPerMonth: FREE_LIMIT,
          price: '0.00',
          currency: 'CHF',
        },
        {
          plan: 'PREMIUM',
          name: 'Chief Inspector',
          gamesPerMonth: PREMIUM_LIMIT,
          price: '7.50',
          currency: 'CHF',
        },
      ]);
    });
  });

  describe('POST /api/checkout/discount', () => {
    it('API-026, OPS-006, API-006: a valid code gives the quote, total "0.00" and 100 %, and changes nothing', async () => {
      const { user, token } = await signedIn();
      const res = await post('/api/checkout/discount', token, {
        plan: 'PREMIUM',
        discountCode: 'school2026',
      }).expect(200);
      expect(res.body).toEqual({
        plan: 'PREMIUM',
        price: '7.50',
        discountPercent: 100,
        total: '0.00',
        currency: 'CHF',
      });
      expect(await planOf(user.id)).toBe('FREE');
    });

    it('OPS-006: codes are compared trimmed and ignoring case; every configured code works', async () => {
      const { token } = await signedIn();
      for (const discountCode of [
        'SCHOOL2026',
        '  School2026  ',
        'demo-code',
        'DEMO-CODE',
      ]) {
        await post('/api/checkout/discount', token, {
          plan: 'PREMIUM',
          discountCode,
        }).expect(200);
      }
    });

    it('OPS-006, API-026: an empty or unknown code gives 400 INVALID_DISCOUNT_CODE', async () => {
      const { user, token } = await signedIn();
      for (const discountCode of [
        '',
        '   ',
        'SCHOOL',
        'School2026,DEMO-CODE',
      ]) {
        const res = await post('/api/checkout/discount', token, {
          plan: 'PREMIUM',
          discountCode,
        }).expect(400);
        expect(res.body).toEqual({
          statusCode: 400,
          code: 'INVALID_DISCOUNT_CODE',
          message: expect.any(String),
        });
      }
      expect(await planOf(user.id)).toBe('FREE');
    });

    it('API-026: ALREADY_ON_PLAN is checked before the code', async () => {
      const { token } = await signedIn({ plan: 'PREMIUM' });
      for (const discountCode of ['School2026', '', 'unknown']) {
        const res = await post('/api/checkout/discount', token, {
          plan: 'PREMIUM',
          discountCode,
        }).expect(409);
        expect(res.body.code).toBe('ALREADY_ON_PLAN');
      }
    });
  });

  describe('POST /api/checkout', () => {
    it('API-026, OPS-006: a valid code moves the user to PREMIUM and returns the UserView', async () => {
      const { user, token } = await signedIn();
      const res = await post('/api/checkout', token, {
        plan: 'PREMIUM',
        discountCode: ' demo-code ',
      }).expect(200);
      expect(res.body).toEqual({
        id: user.id,
        email: user.email,
        role: 'PLAYER',
        plan: 'PREMIUM',
        simulatedFailure: null,
      });
      expect(await planOf(user.id)).toBe('PREMIUM');
      // OPS-007: it stays; a second checkout is ALREADY_ON_PLAN.
      const again = await post('/api/checkout', token, {
        plan: 'PREMIUM',
        discountCode: 'demo-code',
      }).expect(409);
      expect(again.body.code).toBe('ALREADY_ON_PLAN');
    });

    it('OPS-006: an empty or unknown code gives 400 INVALID_DISCOUNT_CODE and changes nothing', async () => {
      const { user, token } = await signedIn();
      for (const discountCode of ['', 'nope']) {
        const res = await post('/api/checkout', token, {
          plan: 'PREMIUM',
          discountCode,
        }).expect(400);
        expect(res.body.code).toBe('INVALID_DISCOUNT_CODE');
      }
      expect(await planOf(user.id)).toBe('FREE');
    });

    it('API-026: ALREADY_ON_PLAN is checked before the code', async () => {
      const { token } = await signedIn({ plan: 'PREMIUM' });
      const res = await post('/api/checkout', token, {
        plan: 'PREMIUM',
        discountCode: 'unknown',
      }).expect(409);
      expect(res.body.code).toBe('ALREADY_ON_PLAN');
    });

    it('OPS-004: after the checkout, the quota uses the premium limit at once', async () => {
      const { user, token } = await signedIn();
      const kase = await createCase(prisma);
      rows.cases.push(kase.id);
      // The quota service of A3, on the app's own database client.
      const quota = new QuotaService(app.get(PrismaService), config);
      const start = () =>
        quota.withQuota(user.id, (tx) =>
          createGame(tx, user, kase, { constants: config.constants }),
        );
      for (let i = 0; i < FREE_LIMIT; i += 1) {
        await start();
      }
      await expect(start()).rejects.toMatchObject({ code: 'QUOTA_EXHAUSTED' });

      await post('/api/checkout', token, {
        plan: 'PREMIUM',
        discountCode: 'School2026',
      }).expect(200);

      for (let i = FREE_LIMIT; i < PREMIUM_LIMIT; i += 1) {
        await start();
      }
      await expect(start()).rejects.toMatchObject({ code: 'QUOTA_EXHAUSTED' });
    });

    it('OPS-006: two simultaneous checkouts, exactly one succeeds', async () => {
      const { token } = await signedIn();
      const body = { plan: 'PREMIUM', discountCode: 'School2026' };
      const results = await Promise.all([
        post('/api/checkout', token, body),
        post('/api/checkout', token, body),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        200, 409,
      ]);
    });
  });

  describe('validation of both checkout routes', () => {
    it('API-002: both need a token', async () => {
      for (const path of ['/api/checkout/discount', '/api/checkout']) {
        await request(server())
          .post(path)
          .send({ plan: 'PREMIUM', discountCode: 'School2026' })
          .expect(401);
      }
    });

    it('API-026, API-003: plan FREE, a missing or extra field, or a code over 50 characters give 400 VALIDATION_FAILED', async () => {
      const { user, token } = await signedIn();
      for (const path of ['/api/checkout/discount', '/api/checkout']) {
        for (const body of [
          { plan: 'FREE', discountCode: 'School2026' },
          { plan: 'premium', discountCode: 'School2026' },
          { discountCode: 'School2026' },
          { plan: 'PREMIUM' },
          { plan: 'PREMIUM', discountCode: 42 },
          { plan: 'PREMIUM', discountCode: 'x'.repeat(51) },
          { plan: 'PREMIUM', discountCode: 'School2026', price: '0.00' },
        ]) {
          const res = await post(path, token, body).expect(400);
          expect(res.body.code).toBe('VALIDATION_FAILED');
          expect(res.body.details).toEqual(expect.any(Array));
        }
      }
      expect(await planOf(user.id)).toBe('FREE');
    });

    it('section 0: the 50-character limit counts code points after trimming', async () => {
      const { token } = await signedIn();
      // 50 emoji (100 UTF-16 units) plus spaces: within the limit, so the code
      // is checked (and unknown), not refused by the schema.
      const res = await post('/api/checkout/discount', token, {
        plan: 'PREMIUM',
        discountCode: `  ${'🔍'.repeat(50)}  `,
      }).expect(400);
      expect(res.body.code).toBe('INVALID_DISCOUNT_CODE');
    });
  });
});

describe('A4 rate limit of the checkout group (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp({
      ...NO_LIMITS,
      checkout: { limit: 3, ttl: 60_000 },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('API-012: /discount and /checkout share one counter; rejected requests count; then 429 TOO_MANY_REQUESTS', async () => {
    const user = await player();
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    const token = login.body.accessToken as string;
    const post = (path: string, discountCode: string) =>
      request(app.getHttpServer())
        .post(path)
        .set('Authorization', `Bearer ${token}`)
        .send({ plan: 'PREMIUM', discountCode });

    await post('/api/checkout/discount', 'wrong').expect(400);
    await post('/api/checkout/discount', 'School2026').expect(200);
    await post('/api/checkout', 'wrong').expect(400);
    const res = await post('/api/checkout', 'School2026').expect(429);
    expect(res.body.code).toBe('TOO_MANY_REQUESTS');
    expect(await planOf(user.id)).toBe('FREE');
    // GET /api/plans has no limit (API-012).
    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer()).get('/api/plans').expect(200);
    }
  });
});
