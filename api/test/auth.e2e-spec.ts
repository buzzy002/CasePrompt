// End-to-end tests of step A2: accounts, authorization and rate limits (API-002,
// API-012, API-020, API-021, DATA-006, SEC-005 to SEC-008, PRIV-003). Each test
// creates its own users with unique emails and deletes only those rows: shared
// tables are never truncated. Needs a migrated PostgreSQL at DATABASE_URL.
import { createHmac, randomUUID } from 'node:crypto';
import { Controller, Get, type LoggerService, Module } from '@nestjs/common';
import { PasswordHasher, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setUpApp } from '../src/app.setup.js';
import { AdminPolicy } from '../src/auth/admin.policy.js';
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
  createAiCall,
  createCase,
  createGame,
  createTestPrisma,
  createTurn,
  createUser,
  deleteTestRows,
  emptyTestRows,
  TEST_PASSWORD,
  type TestRows,
  testConfig,
  type UserOverrides,
} from './factories/index.js';

/** Test-only routes, to check SEC-007 and the AdminPolicy of later steps. */
@Controller('a2-test')
class AuthorizationTestController {
  // SEC-007: no declaration at all, so it must be refused.
  @Get('undeclared')
  undeclared() {
    return { reached: true };
  }

  @Can(AdminPolicy, 'administer')
  @Get('admin')
  admin() {
    return { reached: true };
  }

  @Public()
  @Get('public')
  open() {
    return { reached: true };
  }
}

@Module({ controllers: [AuthorizationTestController] })
class AuthorizationTestModule {}

/** Collects every log line, for SEC-008. */
class CollectingLogger implements LoggerService {
  readonly lines: string[] = [];
  private add(...parts: unknown[]) {
    this.lines.push(parts.map((p) => JSON.stringify(p) ?? String(p)).join(' '));
  }
  log = (...parts: unknown[]) => this.add(...parts);
  error = (...parts: unknown[]) => this.add(...parts);
  warn = (...parts: unknown[]) => this.add(...parts);
  debug = (...parts: unknown[]) => this.add(...parts);
  verbose = (...parts: unknown[]) => this.add(...parts);
  fatal = (...parts: unknown[]) => this.add(...parts);
}

let config: AppConfig;
let prisma: PrismaClient;
let rows: TestRows;

beforeAll(() => {
  config = testConfig();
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

async function user(overrides?: UserOverrides) {
  const row = await createUser(prisma, overrides);
  rows.users.push(row.id);
  return row;
}

/** A unique email, recorded for cleanup once the API has created its account. */
function freshEmail(): string {
  return `a2-${randomUUID()}@test.local`;
}

async function forgetEmail(email: string) {
  const row = await prisma.user.findUnique({ where: { email } });
  if (row !== null) rows.users.push(row.id);
}

/** No limit is reached, unless a test asks for lower limits. */
const NO_LIMITS = Object.fromEntries(
  Object.keys(DEFAULT_RATE_LIMITS).map((group) => [
    group,
    { limit: 1000, ttl: 60_000 },
  ]),
) as Record<RateLimitGroup, RateLimit>;

async function createApp(
  limits: Record<RateLimitGroup, RateLimit> = NO_LIMITS,
  logger: LoggerService | false = false,
): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot(config), AuthorizationTestModule],
  })
    // A cheaper hash than the default, for speed: tests only (SEC-005).
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .overrideProvider(RATE_LIMITS)
    .useValue(limits)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger,
  });
  await setUpApp(app, config);
  return app;
}

/** An HS256 JWT signed with the API's secret, for expired and forged tokens. */
function signToken(claims: Record<string, unknown>, secret = config.jwtSecret) {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const head = encode({ alg: 'HS256', typ: 'JWT' });
  const body = encode(claims);
  const signature = createHmac('sha256', secret)
    .update(`${head}.${body}`)
    .digest('base64url');
  return `${head}.${body}.${signature}`;
}

describe('A2 accounts (e2e)', () => {
  let app: NestExpressApplication;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  async function tokenOf(email: string, password = TEST_PASSWORD) {
    const res = await request(server())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    return res.body.accessToken as string;
  }

  describe('POST /api/auth/register', () => {
    it('API-020: creates a PLAYER on FREE and returns a UserView (API-004)', async () => {
      const email = freshEmail();
      const res = await request(server())
        .post('/api/auth/register')
        .send({ email, password: 'a-good-password' })
        .expect(201);
      await forgetEmail(email);
      expect(res.body).toEqual({
        id: expect.any(String),
        email,
        role: 'PLAYER',
        plan: 'FREE',
        simulatedFailure: null,
      });
    });

    it('API-020: stores the email trimmed and lowercased', async () => {
      const email = freshEmail();
      const res = await request(server())
        .post('/api/auth/register')
        .send({
          email: `  ${email.toUpperCase()} `,
          password: 'a-good-password',
        })
        .expect(201);
      await forgetEmail(email);
      expect(res.body.email).toBe(email);
    });

    it('SEC-005: stores a slow hash of the password, never the password', async () => {
      const email = freshEmail();
      await request(server())
        .post('/api/auth/register')
        .send({ email, password: 'a-good-password' })
        .expect(201);
      await forgetEmail(email);
      const row = await prisma.user.findUniqueOrThrow({ where: { email } });
      expect(row.passwordHash).not.toContain('a-good-password');
      expect(row.passwordHash).toMatch(/^\$scrypt\$/);
    });

    it('API-011: an email that has an account, in any case, gives 409 EMAIL_TAKEN', async () => {
      const existing = await user();
      const res = await request(server())
        .post('/api/auth/register')
        .send({
          email: ` ${existing.email.toUpperCase()}`,
          password: 'a-good-password',
        })
        .expect(409);
      expect(res.body).toEqual({
        statusCode: 409,
        code: 'EMAIL_TAKEN',
        message: expect.any(String),
      });
    });

    it('API-020: an invalid email gives VALIDATION_FAILED on its path', async () => {
      const res = await request(server())
        .post('/api/auth/register')
        .send({ email: 'not-an-email', password: 'a-good-password' })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(res.body.details.map((d: { path: string }) => d.path)).toEqual([
        'email',
      ]);
    });

    it('API-020: an email over 254 characters is refused', async () => {
      const local = 'a'.repeat(64);
      const domain = `${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.e`;
      const email = `${local}@${domain}`; // 64 + 1 + 193 = 258
      const res = await request(server())
        .post('/api/auth/register')
        .send({ email, password: 'a-good-password' })
        .expect(400);
      expect(res.body.details[0]).toEqual({
        path: 'email',
        message: 'Must be at most 254 characters long.',
      });
    });

    it('API-020, section 0: the password is 8 to 128 code points, never trimmed', async () => {
      const tooShort = await request(server())
        .post('/api/auth/register')
        .send({ email: freshEmail(), password: '  1234 ' }) // 7 as typed
        .expect(400);
      expect(tooShort.body.details[0].path).toBe('password');
      const tooLong = await request(server())
        .post('/api/auth/register')
        .send({ email: freshEmail(), password: 'x'.repeat(129) })
        .expect(400);
      expect(tooLong.body.details[0].path).toBe('password');
      // Eight emoji: 16 UTF-16 units but 8 code points, so accepted.
      const email = freshEmail();
      await request(server())
        .post('/api/auth/register')
        .send({ email, password: '🔍'.repeat(8) })
        .expect(201);
      await forgetEmail(email);
      // Spaces around the password are part of it (section 0).
      await request(server())
        .post('/api/auth/login')
        .send({ email, password: ` ${'🔍'.repeat(8)} ` })
        .expect(401);
      await tokenOf(email, '🔍'.repeat(8));
    });

    it('API-003: a role or any other unknown field is refused', async () => {
      const res = await request(server())
        .post('/api/auth/register')
        .send({
          email: freshEmail(),
          password: 'a-good-password',
          role: 'ADMINISTRATOR',
        })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    });
  });

  describe('POST /api/auth/login', () => {
    it('API-020, SEC-006: returns a token lasting at most one day', async () => {
      const player = await user();
      const res = await request(server())
        .post('/api/auth/login')
        .send({ email: player.email, password: TEST_PASSWORD })
        .expect(200);
      expect(Object.keys(res.body).sort()).toEqual([
        'accessToken',
        'expiresIn',
      ]);
      expect(res.body.expiresIn).toBeGreaterThan(0);
      expect(res.body.expiresIn).toBeLessThanOrEqual(24 * 60 * 60);
      const [, payload] = (res.body.accessToken as string).split('.');
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
      expect(claims.exp - claims.iat).toBeLessThanOrEqual(24 * 60 * 60);
    });

    it('API-020: the email is trimmed and lowercased at login too', async () => {
      const player = await user();
      await request(server())
        .post('/api/auth/login')
        .send({
          email: ` ${player.email.toUpperCase()} `,
          password: TEST_PASSWORD,
        })
        .expect(200);
    });

    it('API-020: a wrong password and an unknown email give the same 401', async () => {
      const player = await user();
      const wrongPassword = await request(server())
        .post('/api/auth/login')
        .send({ email: player.email, password: 'not-the-password' })
        .expect(401);
      const unknownEmail = await request(server())
        .post('/api/auth/login')
        .send({ email: freshEmail(), password: TEST_PASSWORD })
        .expect(401);
      expect(wrongPassword.body).toEqual({
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Wrong email or password.',
      });
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it('API-003: a missing password gives VALIDATION_FAILED', async () => {
      const res = await request(server())
        .post('/api/auth/login')
        .send({ email: freshEmail() })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    });
  });

  describe('GET /api/auth/me', () => {
    it('section 5.3: returns the caller as a UserView, without the hash', async () => {
      const player = await user({ plan: 'PREMIUM' });
      const res = await request(server())
        .get('/api/auth/me')
        .auth(await tokenOf(player.email), { type: 'bearer' })
        .expect(200);
      expect(res.body).toEqual({
        id: player.id,
        email: player.email,
        role: 'PLAYER',
        plan: 'PREMIUM',
        simulatedFailure: null,
      });
    });

    it('section 5.3, DATA-023: an administrator sees their own simulated failure', async () => {
      const admin = await user({
        role: 'ADMINISTRATOR',
        simulatedFailure: 'TIMEOUT',
      });
      const res = await request(server())
        .get('/api/auth/me')
        .auth(await tokenOf(admin.email), { type: 'bearer' })
        .expect(200);
      expect(res.body.simulatedFailure).toBe('TIMEOUT');
    });

    it('section 5.3: simulatedFailure is null for a non-administrator, even in a bad row', async () => {
      const player = await user({ simulatedFailure: 'TIMEOUT', unsafe: true });
      const res = await request(server())
        .get('/api/auth/me')
        .auth(await tokenOf(player.email), { type: 'bearer' })
        .expect(200);
      expect(res.body.simulatedFailure).toBeNull();
    });

    it('API-002: a missing, malformed, forged or expired token gives 401 UNAUTHENTICATED', async () => {
      const player = await user();
      const now = Math.floor(Date.now() / 1000);
      const claims = {
        sub: player.id,
        iss: 'caseprompt',
        aud: 'caseprompt-api',
      };
      const tokens = [
        undefined,
        'not-a-token',
        signToken({ ...claims, iat: now, exp: now + 60 }, 'y'.repeat(32)),
        signToken({ ...claims, iat: now - 7200, exp: now - 3600 }),
      ];
      for (const token of tokens) {
        const req = request(server()).get('/api/auth/me');
        if (token !== undefined) req.auth(token, { type: 'bearer' });
        const res = await req.expect(401);
        expect(res.body).toEqual({
          statusCode: 401,
          code: 'UNAUTHENTICATED',
          message: expect.any(String),
        });
      }
      // The same claims, correctly signed and in date, are accepted.
      await request(server())
        .get('/api/auth/me')
        .auth(signToken({ ...claims, iat: now, exp: now + 60 }), {
          type: 'bearer',
        })
        .expect(200);
    });

    it('API-002, OPS-004: a role or plan change applies to the next request', async () => {
      const player = await user();
      const token = await tokenOf(player.email);
      await prisma.user.update({
        where: { id: player.id },
        data: { plan: 'PREMIUM' },
      });
      const res = await request(server())
        .get('/api/auth/me')
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(res.body.plan).toBe('PREMIUM');
    });
  });

  describe('DELETE /api/auth/me', () => {
    it('API-021, DATA-006: deletes the account and its games, keeps call log rows with null ids', async () => {
      const player = await user();
      const kase = await createCase(prisma);
      rows.cases.push(kase.id);
      const game = await createGame(prisma, player, kase);
      await createTurn(prisma, game);
      const call = await createAiCall(prisma, { user: player, game });
      rows.aiCalls.push(call.id);

      await request(server())
        .delete('/api/auth/me')
        .auth(await tokenOf(player.email), { type: 'bearer' })
        .send({ password: TEST_PASSWORD })
        .expect(204);

      expect(
        await prisma.user.findUnique({ where: { id: player.id } }),
      ).toBeNull();
      expect(
        await prisma.game.findUnique({ where: { id: game.id } }),
      ).toBeNull();
      expect(await prisma.turn.count({ where: { gameId: game.id } })).toBe(0);
      expect(
        await prisma.gameAction.count({ where: { gameId: game.id } }),
      ).toBe(0);
      expect(await prisma.gameItem.count({ where: { gameId: game.id } })).toBe(
        0,
      );
      expect(await prisma.condition.count({ where: { gameId: game.id } })).toBe(
        0,
      );
      const kept = await prisma.aiCall.findUniqueOrThrow({
        where: { id: call.id },
      });
      expect(kept).toMatchObject({ userId: null, gameId: null });
      expect(kept.costEur?.toString()).toBe(call.costEur?.toString());
    });

    it('API-002: the token of a deleted account gives 401 UNAUTHENTICATED', async () => {
      const player = await user();
      const token = await tokenOf(player.email);
      await request(server())
        .delete('/api/auth/me')
        .auth(token, { type: 'bearer' })
        .send({ password: TEST_PASSWORD })
        .expect(204);
      const res = await request(server())
        .get('/api/auth/me')
        .auth(token, { type: 'bearer' })
        .expect(401);
      expect(res.body.code).toBe('UNAUTHENTICATED');
    });

    it('API-021: a wrong password gives 401 INVALID_CREDENTIALS and deletes nothing', async () => {
      const player = await user();
      const res = await request(server())
        .delete('/api/auth/me')
        .auth(await tokenOf(player.email), { type: 'bearer' })
        .send({ password: 'not-the-password' })
        .expect(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
      expect(
        await prisma.user.findUnique({ where: { id: player.id } }),
      ).not.toBeNull();
    });

    it('API-021: an administrator can delete their own account', async () => {
      const admin = await user({ role: 'ADMINISTRATOR' });
      await request(server())
        .delete('/api/auth/me')
        .auth(await tokenOf(admin.email), { type: 'bearer' })
        .send({ password: TEST_PASSWORD })
        .expect(204);
      expect(
        await prisma.user.findUnique({ where: { id: admin.id } }),
      ).toBeNull();
    });

    it('API-002: without a token gives 401 UNAUTHENTICATED', async () => {
      const res = await request(server())
        .delete('/api/auth/me')
        .send({ password: TEST_PASSWORD })
        .expect(401);
      expect(res.body.code).toBe('UNAUTHENTICATED');
    });

    it('API-003: a missing password gives VALIDATION_FAILED', async () => {
      const player = await user();
      const res = await request(server())
        .delete('/api/auth/me')
        .auth(await tokenOf(player.email), { type: 'bearer' })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    });
  });

  describe('authorization', () => {
    it('SEC-007: a route without a declaration is refused', async () => {
      const player = await user();
      const guest = await request(server())
        .get('/api/a2-test/undeclared')
        .expect(401);
      expect(guest.body.code).toBe('UNAUTHENTICATED');
      const signedIn = await request(server())
        .get('/api/a2-test/undeclared')
        .auth(await tokenOf(player.email), { type: 'bearer' })
        .expect(403);
      expect(signedIn.body).toEqual({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: expect.any(String),
      });
    });

    it('SEC-007: a @Public() route needs no token', async () => {
      await request(server()).get('/api/a2-test/public').expect(200);
    });

    it('API-002: AdminPolicy gives 401 to guests, 403 to players, and lets administrators in', async () => {
      const player = await user();
      const admin = await user({ role: 'ADMINISTRATOR' });
      await request(server()).get('/api/a2-test/admin').expect(401);
      const forbidden = await request(server())
        .get('/api/a2-test/admin')
        .auth(await tokenOf(player.email), { type: 'bearer' })
        .expect(403);
      expect(forbidden.body.code).toBe('FORBIDDEN');
      await request(server())
        .get('/api/a2-test/admin')
        .auth(await tokenOf(admin.email), { type: 'bearer' })
        .expect(200);
    });
  });

  describe('npm run make-admin (API-030)', () => {
    it('API-030: makes a user ADMINISTRATOR, applied on the next request', async () => {
      const player = await user();
      const token = await tokenOf(player.email);
      await request(server())
        .get('/api/a2-test/admin')
        .auth(token, { type: 'bearer' })
        .expect(403);
      expect(
        await changeRole(prisma, { email: player.email, demote: false }),
      ).toBe('ADMINISTRATOR');
      await request(server())
        .get('/api/a2-test/admin')
        .auth(token, { type: 'bearer' })
        .expect(200);
    });

    it('API-030, DATA-023: --demote makes a user PLAYER and clears simulatedFailure', async () => {
      const admin = await user({
        role: 'ADMINISTRATOR',
        simulatedFailure: 'UNUSABLE',
      });
      expect(
        await changeRole(prisma, { email: admin.email, demote: true }),
      ).toBe('PLAYER');
      const row = await prisma.user.findUniqueOrThrow({
        where: { id: admin.id },
      });
      expect(row).toMatchObject({ role: 'PLAYER', simulatedFailure: null });
    });

    it('API-030: an unknown email changes nothing', async () => {
      expect(
        await changeRole(prisma, { email: freshEmail(), demote: false }),
      ).toBeNull();
    });
  });
});

describe('A2 rate limits (e2e)', () => {
  // API-012: the same groups as in production, with low limits so tests are short.
  const LOW: Record<RateLimitGroup, RateLimit> = {
    ...NO_LIMITS,
    register: { limit: 2, ttl: 60_000 },
    login: { limit: 3, ttl: 60_000 },
  };
  let app: NestExpressApplication;
  const server = () => app.getHttpServer();
  let ipCounter = 0;
  /** A client IP no other test uses (SEC-001: the proxy sets X-Forwarded-For). */
  const newIp = () => `203.0.113.${++ipCounter}`;

  beforeAll(async () => {
    app = await createApp(LOW);
  });

  afterAll(async () => {
    await app.close();
  });

  it('API-012: register is limited per client IP, and every request counts', async () => {
    const ip = newIp();
    // Rejected requests count too (API-012).
    for (let i = 0; i < LOW.register.limit; i++) {
      await request(server())
        .post('/api/auth/register')
        .set('X-Forwarded-For', ip)
        .send({ email: 'bad' })
        .expect(400);
    }
    const res = await request(server())
      .post('/api/auth/register')
      .set('X-Forwarded-For', ip)
      .send({ email: freshEmail(), password: 'a-good-password' })
      .expect(429);
    expect(res.body).toEqual({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
      message: expect.any(String),
    });
    // Another IP is not affected.
    const email = freshEmail();
    await request(server())
      .post('/api/auth/register')
      .set('X-Forwarded-For', newIp())
      .send({ email, password: 'a-good-password' })
      .expect(201);
    await forgetEmail(email);
  });

  it('API-012: login is limited per IP, and wrong passwords count', async () => {
    const player = await user();
    const ip = newIp();
    for (let i = 0; i < LOW.login.limit; i++) {
      await request(server())
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: player.email, password: 'wrong-password' })
        .expect(401);
    }
    // Even the right password is refused once the limit is reached.
    await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: player.email, password: TEST_PASSWORD })
      .expect(429);
  });

  it('API-012: the login and register groups have separate counters', async () => {
    const player = await user();
    const ip = newIp();
    for (let i = 0; i < LOW.register.limit; i++) {
      await request(server())
        .post('/api/auth/register')
        .set('X-Forwarded-For', ip)
        .send({})
        .expect(400);
    }
    await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: player.email, password: TEST_PASSWORD })
      .expect(200);
  });

  it('API-012: DELETE /api/auth/me is limited per user, with its own counter per account', async () => {
    const ip = newIp();
    const tokens: string[] = [];
    for (const player of [await user(), await user()]) {
      const res = await request(server())
        .post('/api/auth/login')
        .set('X-Forwarded-For', newIp())
        .send({ email: player.email, password: TEST_PASSWORD })
        .expect(200);
      tokens.push(res.body.accessToken as string);
    }
    // The first user, from one IP, reaches the limit with wrong passwords.
    for (let i = 0; i < LOW.login.limit; i++) {
      await request(server())
        .delete('/api/auth/me')
        .set('X-Forwarded-For', ip)
        .auth(tokens[0], { type: 'bearer' })
        .send({ password: 'wrong-password' })
        .expect(401);
    }
    await request(server())
      .delete('/api/auth/me')
      .set('X-Forwarded-For', ip)
      .auth(tokens[0], { type: 'bearer' })
      .send({ password: TEST_PASSWORD })
      .expect(429);
    // The second user, from the same IP, still has their own allowance.
    await request(server())
      .delete('/api/auth/me')
      .set('X-Forwarded-For', ip)
      .auth(tokens[1], { type: 'bearer' })
      .send({ password: TEST_PASSWORD })
      .expect(204);
    // And the IP itself can still log in: guests are counted per IP.
    const other = await user();
    await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: other.email, password: TEST_PASSWORD })
      .expect(200);
  });

  it('API-007: authentication is checked before the rate limit', async () => {
    const ip = newIp();
    for (let i = 0; i < LOW.login.limit + 2; i++) {
      const res = await request(server())
        .delete('/api/auth/me')
        .set('X-Forwarded-For', ip)
        .send({ password: TEST_PASSWORD })
        .expect(401);
      expect(res.body.code).toBe('UNAUTHENTICATED');
    }
  });

  it('API-012: routes outside the groups have no limit', async () => {
    const player = await user();
    const login = await request(server())
      .post('/api/auth/login')
      .set('X-Forwarded-For', newIp())
      .send({ email: player.email, password: TEST_PASSWORD })
      .expect(200);
    for (let i = 0; i < LOW.login.limit + 2; i++) {
      await request(server())
        .get('/api/auth/me')
        .auth(login.body.accessToken as string, { type: 'bearer' })
        .expect(200);
    }
  });
});

describe('A2 logs (e2e)', () => {
  it('SEC-008: logs never contain a password, a token or an auth request body', async () => {
    const logger = new CollectingLogger();
    const app = await createApp(NO_LIMITS, logger);
    try {
      const server = app.getHttpServer();
      const email = freshEmail();
      const password = `secret-${randomUUID()}`;
      await request(server)
        .post('/api/auth/register')
        .send({ email, password })
        .expect(201);
      await forgetEmail(email);
      const login = await request(server)
        .post('/api/auth/login')
        .send({ email, password })
        .expect(200);
      const token = login.body.accessToken as string;
      await request(server)
        .post('/api/auth/login')
        .send({ email, password: `${password}x` })
        .expect(401);
      await request(server)
        .get('/api/auth/me')
        .auth(`${token}x`, { type: 'bearer' })
        .expect(401);
      await request(server)
        .delete('/api/auth/me')
        .auth(token, { type: 'bearer' })
        .send({ password })
        .expect(204);
      const log = logger.lines.join('\n');
      expect(log).not.toContain(password);
      expect(log).not.toContain(token);
      expect(log).not.toContain(email);
    } finally {
      await app.close();
    }
  });
});
