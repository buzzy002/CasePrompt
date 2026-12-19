// End-to-end tests of step A5: the administrator user routes (section 5.5,
// API-030 to API-032, DATA-023, OPS-004). Each test creates its own users with
// unique emails and deletes only those rows: shared tables are never truncated.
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
import { changeRole } from '../src/users/make-admin.js';
import {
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

async function tokenOf(row: { email: string }) {
  const res = await request(server())
    .post('/api/auth/login')
    .send({ email: row.email, password: TEST_PASSWORD })
    .expect(200);
  return res.body.accessToken as string;
}

async function signedIn(overrides?: UserOverrides) {
  const row = await user(overrides);
  return { user: row, token: await tokenOf(row) };
}

const asAdmin = () => signedIn({ role: 'ADMINISTRATOR' });

function call(method: 'get' | 'patch' | 'put', path: string, token?: string) {
  const req = request(server())[method](path);
  return token === undefined
    ? req
    : req.set('Authorization', `Bearer ${token}`);
}

describe('A5 administrator user routes (e2e)', () => {
  describe('section 5.5: role checks', () => {
    it('section 5.5: a player gets 403 FORBIDDEN on every route, and changes nothing', async () => {
      const { user: me, token } = await signedIn();
      const other = await user();
      for (const res of [
        await call('get', '/api/users', token),
        await call('patch', `/api/users/${other.id}`, token).send({
          plan: 'PREMIUM',
        }),
        await call('put', '/api/admin/simulated-failure', token).send({
          kind: 'TIMEOUT',
        }),
      ]) {
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('FORBIDDEN');
      }
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).plan,
      ).toBe('FREE');
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: me.id } }))
          .simulatedFailure,
      ).toBeNull();
    });

    it('API-002: no token gives 401 UNAUTHENTICATED', async () => {
      const res = await call('get', '/api/users').expect(401);
      expect(res.body.code).toBe('UNAUTHENTICATED');
    });

    it('API-007: a player with an invalid body gets 403, not 400', async () => {
      const { token } = await signedIn();
      const res = await call('put', '/api/admin/simulated-failure', token)
        .send({ kind: 'NOPE' })
        .expect(403);
      expect(res.body.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /api/users', () => {
    it('API-032: the whole list in the shape of 5.5, never passwordHash', async () => {
      const { token } = await asAdmin();
      const premium = await user({ plan: 'PREMIUM' });
      const res = await call('get', '/api/users', token).expect(200);
      expect(Array.isArray(res.body)).toBe(true);
      const row = (res.body as { id: string }[]).find(
        (u) => u.id === premium.id,
      );
      expect(row).toEqual({
        id: premium.id,
        email: premium.email,
        role: 'PLAYER',
        plan: 'PREMIUM',
        createdAt: premium.createdAt.toISOString(),
      });
      for (const u of res.body as object[]) {
        expect(Object.keys(u).sort()).toEqual([
          'createdAt',
          'email',
          'id',
          'plan',
          'role',
        ]);
      }
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      expect(JSON.stringify(res.body)).not.toContain('$');
    });
  });

  describe('PATCH /api/users/:userId', () => {
    it('API-030: changes the plan and returns the user in the shape of 5.5', async () => {
      const { token } = await asAdmin();
      const target = await user();
      const res = await call('patch', `/api/users/${target.id}`, token)
        .send({ plan: 'PREMIUM' })
        .expect(200);
      expect(res.body).toEqual({
        id: target.id,
        email: target.email,
        role: 'PLAYER',
        plan: 'PREMIUM',
        createdAt: target.createdAt.toISOString(),
      });
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: target.id } }))
          .plan,
      ).toBe('PREMIUM');
    });

    it("OPS-004, API-002: the plan change is visible on the player's next request", async () => {
      const { token } = await asAdmin();
      const { user: target, token: targetToken } = await signedIn();
      await call('patch', `/api/users/${target.id}`, token)
        .send({ plan: 'PREMIUM' })
        .expect(200);
      const me = await call('get', '/api/auth/me', targetToken).expect(200);
      expect(me.body.plan).toBe('PREMIUM');
      await call('patch', `/api/users/${target.id}`, token)
        .send({ plan: 'FREE' })
        .expect(200);
      expect(
        (await call('get', '/api/auth/me', targetToken).expect(200)).body.plan,
      ).toBe('FREE');
    });

    it('API-030: the role and any other field cannot be changed (400 VALIDATION_FAILED)', async () => {
      const { token } = await asAdmin();
      const target = await user();
      for (const body of [
        { role: 'ADMINISTRATOR' },
        { plan: 'PREMIUM', role: 'ADMINISTRATOR' },
        { plan: 'GOLD' },
        {},
      ]) {
        const res = await call('patch', `/api/users/${target.id}`, token)
          .send(body)
          .expect(400);
        expect(res.body.code).toBe('VALIDATION_FAILED');
      }
      const after = await prisma.user.findUniqueOrThrow({
        where: { id: target.id },
      });
      expect(after.role).toBe('PLAYER');
      expect(after.plan).toBe('FREE');
    });

    it('API-005: a malformed or unknown user id gives 404 NOT_FOUND', async () => {
      const { token } = await asAdmin();
      for (const id of ['not-a-uuid', '00000000-0000-4000-8000-000000000000']) {
        const res = await call('patch', `/api/users/${id}`, token)
          .send({ plan: 'PREMIUM' })
          .expect(404);
        expect(res.body).toEqual({
          statusCode: 404,
          code: 'NOT_FOUND',
          message: expect.any(String),
        });
      }
    });
  });

  describe('PUT /api/admin/simulated-failure', () => {
    it("API-031: sets the caller's own simulated failure, read back from GET /api/auth/me", async () => {
      const { user: admin, token } = await asAdmin();
      for (const kind of [
        'TIMEOUT',
        'UNAVAILABLE',
        'CREDIT_EXHAUSTED',
        'UNUSABLE',
      ]) {
        const res = await call('put', '/api/admin/simulated-failure', token)
          .send({ kind })
          .expect(200);
        expect(res.body).toEqual({ kind });
        const me = await call('get', '/api/auth/me', token).expect(200);
        expect(me.body.simulatedFailure).toBe(kind);
      }
      const off = await call('put', '/api/admin/simulated-failure', token)
        .send({ kind: null })
        .expect(200);
      expect(off.body).toEqual({ kind: null });
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: admin.id } }))
          .simulatedFailure,
      ).toBeNull();
    });

    it('API-031, AI-063: only the caller is changed, never another administrator', async () => {
      const { token } = await asAdmin();
      const other = await user({ role: 'ADMINISTRATOR' });
      await call('put', '/api/admin/simulated-failure', token)
        .send({ kind: 'TIMEOUT' })
        .expect(200);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: other.id } }))
          .simulatedFailure,
      ).toBeNull();
    });

    it('API-031: the kind is required and must be one of the four kinds or null', async () => {
      const { token } = await asAdmin();
      for (const body of [
        {},
        { kind: 'timeout' },
        { kind: 'BROKEN' },
        { kind: null, userId: 'x' },
      ]) {
        const res = await call('put', '/api/admin/simulated-failure', token)
          .send(body)
          .expect(400);
        expect(res.body.code).toBe('VALIDATION_FAILED');
      }
    });

    it('DATA-023, API-030: make-admin --demote clears the simulated failure', async () => {
      const { user: admin, token } = await asAdmin();
      await call('put', '/api/admin/simulated-failure', token)
        .send({ kind: 'UNUSABLE' })
        .expect(200);
      await changeRole(prisma, { email: admin.email, demote: true });
      const after = await prisma.user.findUniqueOrThrow({
        where: { id: admin.id },
      });
      expect(after.role).toBe('PLAYER');
      expect(after.simulatedFailure).toBeNull();
      // The demoted user is a player at once (API-002).
      await call('put', '/api/admin/simulated-failure', token)
        .send({ kind: 'TIMEOUT' })
        .expect(403);
    });
  });
});
