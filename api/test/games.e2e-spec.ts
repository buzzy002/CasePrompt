// End-to-end tests of step E4: the case routes, the image route and the read and
// start routes of games (section 5.4, 5.6). Each test creates its own users and
// cases with unique ids and deletes only those rows: shared tables are never
// truncated.
import { randomUUID } from 'node:crypto';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
import { IMAGES_DIR } from '../src/images/images-dir.js';
import {
  assertGameInvariants,
  createCase,
  createGame,
  createTestPrisma,
  createTurn,
  createUser,
  type CreatedCase,
  deleteTestRows,
  emptyTestRows,
  type GameOverrides,
  TEST_IMAGES_DIR,
  TEST_PASSWORD,
  type TestRows,
  testCaseFile,
  type UserOverrides,
} from './factories/index.js';

const FREE_LIMIT = 2;
const RESOLUTION_TURN_LIMIT = 4;
const PLAYER_TEXT_MAX = 321;
const MAX_UNUSABLE = 3;

let config: AppConfig;
let prisma: PrismaClient;
let rows: TestRows;
let kase: CreatedCase;
/** The folder the image route serves in these tests (API-040). */
let imagesDir: string;
/** A file of that folder that no case references (API-041). */
let unreferencedImage: string;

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
    // API-040: the images folder is a parameter of the image module.
    .overrideProvider(IMAGES_DIR)
    .useValue(imagesDir)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  await setUpApp(app, config);
  return app;
}

beforeAll(() => {
  // Constants from the config module (section 0.1), set apart from their
  // defaults so the tests show where each value comes from.
  const env = currentEnvironment();
  config = loadConfig({
    ...env,
    JWT_SECRET: env['JWT_SECRET']?.trim() || 'x'.repeat(32),
    AI_PROVIDER: env['AI_PROVIDER']?.trim() || 'fake',
    QUOTA_FREE_GAMES_PER_MONTH: String(FREE_LIMIT),
    RESOLUTION_TURN_LIMIT: String(RESOLUTION_TURN_LIMIT),
    PLAYER_TEXT_MAX: String(PLAYER_TEXT_MAX),
    MAX_UNUSABLE_ANSWERS_PER_GAME: String(MAX_UNUSABLE),
  });
  prisma = createTestPrisma(config);

  // The fixture images, plus one file that no case names.
  imagesDir = mkdtempSync(join(tmpdir(), 'e4-images-'));
  for (const name of ['test-office.png', 'test-court.png']) {
    copyFileSync(join(TEST_IMAGES_DIR, name), join(imagesDir, name));
  }
  unreferencedImage = `unreferenced-${randomUUID()}.png`;
  copyFileSync(
    join(TEST_IMAGES_DIR, 'test-office.png'),
    join(imagesDir, unreferencedImage),
  );
});

afterAll(async () => {
  await prisma.$disconnect();
  rmSync(imagesDir, { recursive: true, force: true });
});

beforeEach(async () => {
  rows = emptyTestRows();
  kase = await createCase(prisma);
  rows.cases.push(kase.id);
});

afterEach(async () => {
  await deleteTestRows(prisma, rows);
});

async function player(overrides?: UserOverrides) {
  const row = await createUser(prisma, overrides);
  rows.users.push(row.id);
  return row;
}

async function retiredCase(): Promise<CreatedCase> {
  const retired = await createCase(prisma);
  rows.cases.push(retired.id);
  await prisma.case.update({
    where: { id: retired.id },
    data: { active: false },
  });
  return retired;
}

function game(
  user: { id: string },
  overrides: GameOverrides = {},
  of: { id: string } = kase,
) {
  return createGame(prisma, user, of, {
    constants: config.constants,
    ...overrides,
  });
}

/** The CaseView of 5.3 of a case created by the factory. */
function caseViewOf(c: CreatedCase) {
  return {
    id: c.id,
    title: c.title,
    side: c.side,
    actionLimit: c.actionLimit,
    intro: c.intro,
    sceneImage: c.sceneImage,
    resolutionCharacter: c.resolutionCharacter,
    resolutionImage: c.resolutionImage,
  };
}

/** Every secret text of the test case (ENG-061): none may reach a response. */
function secretsOf(c: CreatedCase): string[] {
  return [
    c.truth,
    c.aiGuidance,
    c.sceneDescription,
    ...c.sceneDetails,
    c.resolutionTone,
    ...c.actions.flatMap((a) => [a.description, a.aiHint, a.id]),
    ...c.items.flatMap((i) => [i.meaning, i.id]),
    ...c.endings.flatMap((e) => [e.aiHint, e.id]),
  ].filter((s): s is string => typeof s === 'string' && s.length > 0);
}

/** The description of an item is secret too, until the player owns it (7.7, ENG-061). */
function expectNoDescription(body: unknown, c: CreatedCase) {
  const text = JSON.stringify(body);
  expect(text).not.toContain('"description"');
  for (const { description } of c.items) {
    if (description !== null) {
      expect(text).not.toContain(JSON.stringify(description).slice(1, -1));
    }
  }
}

function expectNoSecret(body: unknown, c: CreatedCase) {
  const text = JSON.stringify(body);
  for (const secret of secretsOf(c)) {
    expect(text).not.toContain(secret);
  }
  for (const field of [
    'truth',
    'aiGuidance',
    'aiHint',
    'meaning',
    'sceneDescription',
    'sceneDetails',
    'resolutionTone',
    'conditions',
    'unusableAnswers',
    'userId',
    'turnStartedAt',
    'endingId',
  ]) {
    expect(text).not.toContain(`"${field}"`);
  }
}

describe('E4 routes (e2e)', () => {
  let app: NestExpressApplication;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  async function tokenOf(user: { email: string }) {
    const res = await request(server())
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    return res.body.accessToken as string;
  }

  async function signedIn(overrides?: UserOverrides) {
    const user = await player(overrides);
    return { user, token: await tokenOf(user) };
  }

  function get(token: string, path: string) {
    return request(server()).get(path).set('Authorization', `Bearer ${token}`);
  }

  function start(token: string, body: unknown) {
    return request(server())
      .post('/api/games')
      .set('Authorization', `Bearer ${token}`)
      .send(body as object);
  }

  function expectNotFound(res: request.Response) {
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: expect.any(String),
    });
  }

  describe('GET /api/cases and /api/cases/:caseId', () => {
    it('API-002: both need a token', async () => {
      await request(server()).get('/api/cases').expect(401);
      await request(server()).get(`/api/cases/${kase.id}`).expect(401);
    });

    it('API-004, ENG-063: lists active cases as the exact CaseView of 5.3, no secret', async () => {
      const { token } = await signedIn();
      const res = await get(token, '/api/cases').expect(200);
      const mine = (res.body as { id: string }[]).find((c) => c.id === kase.id);
      expect(mine).toEqual(caseViewOf(kase));
      expectNoSecret(res.body, kase);
      expectNoDescription(res.body, kase);
    });

    it('CASE-037: a retired case is not listed, and reading it gives 404', async () => {
      const { token } = await signedIn();
      const retired = await retiredCase();
      const res = await get(token, '/api/cases').expect(200);
      const ids = (res.body as { id: string }[]).map((c) => c.id);
      expect(ids).toContain(kase.id);
      expect(ids).not.toContain(retired.id);
      expectNotFound(await get(token, `/api/cases/${retired.id}`));
    });

    it('API-004: GET /api/cases/:caseId is the exact CaseView', async () => {
      const { token } = await signedIn();
      const res = await get(token, `/api/cases/${kase.id}`).expect(200);
      expect(res.body).toEqual(caseViewOf(kase));
    });

    it('API-005: a malformed or unknown case id gives 404 NOT_FOUND, never 400', async () => {
      const { token } = await signedIn();
      for (const id of [
        'Not_A_Case',
        'a--b',
        '-a',
        'x'.repeat(51),
        `unknown-${randomUUID()}`,
      ]) {
        expectNotFound(await get(token, `/api/cases/${id}`));
      }
    });
  });

  describe('GET /api/images/:fileName', () => {
    it('API-041: public, serves a referenced image with its content type', async () => {
      const res = await request(server())
        .get(`/api/images/${kase.sceneImage}`)
        .buffer(true)
        .parse((r, done) => {
          const chunks: Buffer[] = [];
          r.on('data', (c: Buffer) => chunks.push(c));
          r.on('end', () => done(null, Buffer.concat(chunks)));
        })
        .expect(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.body as Buffer).toEqual(
        readFileSync(join(TEST_IMAGES_DIR, kase.sceneImage)),
      );
      await request(server())
        .get(`/api/images/${kase.resolutionImage}`)
        .expect(200);
    });

    it('API-041, API-005: "../" and other malformed names give 404 before any disk access', async () => {
      for (const name of [
        '..%2Fx.png',
        '..%2F..%2Fpackage.json',
        '%2E%2E%2Fx.png',
        'TEST-OFFICE.png',
        'test-office.gif',
        'test office.png',
      ]) {
        expectNotFound(await request(server()).get(`/api/images/${name}`));
      }
    });

    it('API-041: a file of the folder that no case references gives 404', async () => {
      expectNotFound(
        await request(server()).get(`/api/images/${unreferencedImage}`),
      );
    });

    it('API-041: serves the image of an item', async () => {
      // The name is unique, so no other case references it.
      const image = `item-${randomUUID()}.png`;
      const source = join(TEST_IMAGES_DIR, 'test-office.png');
      copyFileSync(source, join(imagesDir, image));
      expectNotFound(await request(server()).get(`/api/images/${image}`));

      const file = testCaseFile();
      file.items.key.image = image;
      const c = await createCase(prisma, file, { imagesDir });
      rows.cases.push(c.id);
      const res = await request(server())
        .get(`/api/images/${image}`)
        .expect(200);
      expect(res.headers['content-type']).toBe('image/png');
    });

    it('API-041: a referenced name whose file is missing from the folder gives 404', async () => {
      // The case is written with the image present elsewhere (CASE-022), but the
      // folder the route serves does not hold it.
      const other = mkdtempSync(join(tmpdir(), 'e4-missing-'));
      try {
        const missing = `missing-${randomUUID()}.png`;
        copyFileSync(
          join(TEST_IMAGES_DIR, 'test-office.png'),
          join(other, missing),
        );
        copyFileSync(
          join(TEST_IMAGES_DIR, 'test-court.png'),
          join(other, 'test-court.png'),
        );
        const file = testCaseFile();
        file.scene.image = missing;
        const c = await createCase(prisma, file, { imagesDir: other });
        rows.cases.push(c.id);
        expectNotFound(await request(server()).get(`/api/images/${missing}`));
      } finally {
        rmSync(other, { recursive: true, force: true });
      }
    });
  });

  describe('POST /api/games', () => {
    it('API-002: needs a token', async () => {
      await request(server())
        .post('/api/games')
        .send({ caseId: kase.id })
        .expect(401);
    });

    it('ENG-010, ENG-080: creates a new game with the start values and returns its GameView (201)', async () => {
      const { user, token } = await signedIn();
      const res = await start(token, { caseId: kase.id }).expect(201);
      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: res.body.id as string },
        include: { done: true, items: true, conditions: true, turns: true },
      });
      expect(stored.userId).toBe(user.id);
      expect(stored.caseId).toBe(kase.id);
      expect(stored.phase).toBe('INVESTIGATION');
      expect(stored.actionsLeft).toBe(kase.actionLimit);
      expect(stored.resolutionTurnsLeft).toBe(RESOLUTION_TURN_LIMIT);
      expect(stored.unusableAnswers).toBe(0);
      expect(stored.endingId).toBeNull();
      expect(stored.finishedAt).toBeNull();
      expect(stored.turnStartedAt).toBeNull();
      expect(stored.done).toEqual([]);
      expect(stored.items).toEqual([]);
      expect(stored.conditions).toEqual([]);
      expect(stored.turns).toEqual([]);
      expect(res.body).toEqual({
        id: stored.id,
        case: caseViewOf(kase),
        phase: 'INVESTIGATION',
        actionsLeft: kase.actionLimit,
        resolutionTurnsLeft: RESOLUTION_TURN_LIMIT,
        playerTextMax: PLAYER_TEXT_MAX,
        blocked: false,
        evidenceFile: [],
        history: [],
        ending: null,
        startedAt: stored.startedAt.toISOString(),
        finishedAt: null,
      });
      await assertGameInvariants(prisma, stored.id);
    });

    it('ENG-080, ENG-082: a replay is a new game; earlier games are kept', async () => {
      const { user, token } = await signedIn();
      const first = await start(token, { caseId: kase.id }).expect(201);
      const second = await start(token, { caseId: kase.id }).expect(201);
      expect(second.body.id).not.toBe(first.body.id);
      expect(
        await prisma.game.count({
          where: { userId: user.id, caseId: kase.id },
        }),
      ).toBe(2);
    });

    it('API-022, CASE-037: an unknown or retired case gives 404 and creates nothing', async () => {
      const { user, token } = await signedIn();
      const retired = await retiredCase();
      for (const caseId of [`unknown-${randomUUID()}`, retired.id]) {
        expectNotFound(await start(token, { caseId }));
      }
      expect(await prisma.game.count({ where: { userId: user.id } })).toBe(0);
    });

    it('CASE-037: a start at the same moment as the retirement waits for it, then gives 404 and creates nothing', async () => {
      const { user, token } = await signedIn();
      const content = await createCase(prisma);
      rows.cases.push(content.id);
      let starting: Promise<request.Response> | undefined;
      await prisma.$transaction(async (tx) => {
        await tx.case.update({
          where: { id: content.id },
          data: { active: false },
        });
        // Not committed yet: the first check of the start still sees it active.
        starting = start(token, { caseId: content.id }).then((res) => res);
        await new Promise((resolve) => setTimeout(resolve, 500));
      });
      expectNotFound(await starting!);
      expect(await prisma.game.count({ where: { userId: user.id } })).toBe(0);
    });

    it('API-003: a missing, malformed or extra field gives 400 VALIDATION_FAILED', async () => {
      const { user, token } = await signedIn();
      for (const body of [
        {},
        { caseId: 42 },
        { caseId: 'Not A Case' },
        { caseId: kase.id, phase: 'RESOLUTION' },
        { caseId: kase.id, items: ['letter'] },
      ]) {
        const res = await start(token, body).expect(400);
        expect(res.body.code).toBe('VALIDATION_FAILED');
        expect(res.body.details).toEqual(expect.any(Array));
      }
      expect(await prisma.game.count({ where: { userId: user.id } })).toBe(0);
    });

    it('ENG-083: when the quota is used up, 429 QUOTA_EXHAUSTED and no game is created', async () => {
      const { user, token } = await signedIn();
      for (let i = 0; i < FREE_LIMIT; i += 1) {
        await start(token, { caseId: kase.id }).expect(201);
      }
      const res = await start(token, { caseId: kase.id }).expect(429);
      expect(res.body.code).toBe('QUOTA_EXHAUSTED');
      expect(await prisma.game.count({ where: { userId: user.id } })).toBe(
        FREE_LIMIT,
      );
    });

    it('API-022: the case is checked before the quota (404, not 429)', async () => {
      const { user, token } = await signedIn();
      for (let i = 0; i < FREE_LIMIT; i += 1) {
        await game(user);
      }
      const retired = await retiredCase();
      expectNotFound(await start(token, { caseId: retired.id }));
      expect(
        (await start(token, { caseId: kase.id }).expect(429)).body.code,
      ).toBe('QUOTA_EXHAUSTED');
    });

    it('ENG-083: administrators have no quota', async () => {
      const { token } = await signedIn({ role: 'ADMINISTRATOR' });
      for (let i = 0; i <= FREE_LIMIT; i += 1) {
        await start(token, { caseId: kase.id }).expect(201);
      }
    });

    it('OPS-003: two simultaneous starts on the last free slot, exactly one succeeds', async () => {
      const { user, token } = await signedIn();
      for (let i = 0; i < FREE_LIMIT - 1; i += 1) {
        await game(user);
      }
      const results = await Promise.all([
        start(token, { caseId: kase.id }),
        start(token, { caseId: kase.id }),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 429,
      ]);
      const refused = results.find((r) => r.status === 429)!;
      expect(refused.body.code).toBe('QUOTA_EXHAUSTED');
      expect(await prisma.game.count({ where: { userId: user.id } })).toBe(
        FREE_LIMIT,
      );
    });
  });

  describe('GET /api/games', () => {
    it('API-002: needs a token', async () => {
      await request(server()).get('/api/games').expect(401);
    });

    it("API-032, API-004: the whole list of the caller's games, newest first, as GameSummary", async () => {
      const { user, token } = await signedIn();
      const other = await player();
      const oldest = await game(user, {
        startedAt: new Date('2026-12-01T10:00:00Z'),
      });
      const finished = await game(user, {
        done: ['open_door', 'open_chest'],
        phase: 'FINISHED',
        ending: 'acquitted',
        startedAt: new Date('2026-12-02T10:00:00Z'),
        finishedAt: new Date('2026-12-02T11:00:00Z'),
      });
      const newest = await game(user, {
        phase: 'RESOLUTION',
        startedAt: new Date('2026-12-03T10:00:00Z'),
      });
      await game(other);

      const res = await get(token, '/api/games').expect(200);
      expect(res.body).toEqual([
        {
          id: newest.id,
          caseId: kase.id,
          caseTitle: kase.title,
          phase: 'RESOLUTION',
          outcome: null,
          startedAt: '2026-12-03T10:00:00.000Z',
          finishedAt: null,
        },
        {
          id: finished.id,
          caseId: kase.id,
          caseTitle: kase.title,
          phase: 'FINISHED',
          outcome: 'WIN',
          startedAt: '2026-12-02T10:00:00.000Z',
          finishedAt: '2026-12-02T11:00:00.000Z',
        },
        {
          id: oldest.id,
          caseId: kase.id,
          caseTitle: kase.title,
          phase: 'INVESTIGATION',
          outcome: null,
          startedAt: '2026-12-01T10:00:00.000Z',
          finishedAt: null,
        },
      ]);
      expectNoSecret(res.body, kase);
      expectNoDescription(res.body, kase);
    });

    it('API-032: an empty list for a player without games', async () => {
      const { token } = await signedIn();
      await get(token, '/api/games').expect(200, []);
    });
  });

  describe('GET /api/games/:gameId', () => {
    it('ENG-081, ENG-090, ENG-091, API-004: the GameView of a finished game with items and turns matches 5.3 exactly', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, {
        done: ['open_door', 'open_chest', 'search_drawer'],
        conditions: ['sprained ankle'],
        phase: 'FINISHED',
        ending: 'acquitted',
        unusableAnswers: 1,
      });
      await createTurn(prisma, g, {
        phase: 'INVESTIGATION',
        text: 'I open the door.',
        narration: 'It creaks.',
        actionCode: 'open_door',
      });
      await createTurn(prisma, g, {
        phase: 'INVESTIGATION',
        text: 'I look around.',
        narration: 'Dust everywhere.',
        actionCode: null,
      });
      await createTurn(prisma, g, {
        phase: 'RESOLUTION',
        text: 'The letter proves it.',
        narration: 'The judge nods.',
        actionCode: null,
      });
      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: g.id },
      });

      const res = await get(token, `/api/games/${g.id}`).expect(200);
      const ending = kase.endings.find((e) => e.code === 'acquitted')!;
      const open = kase.actions.find((a) => a.code === 'open_door')!;
      expect(res.body).toEqual({
        id: g.id,
        case: caseViewOf(kase),
        phase: 'FINISHED',
        actionsLeft: stored.actionsLeft,
        resolutionTurnsLeft: stored.resolutionTurnsLeft,
        playerTextMax: PLAYER_TEXT_MAX,
        blocked: false,
        // ENG-090: in the order gained (open_chest, then search_drawer), then by id.
        evidenceFile: [
          {
            code: 'letter',
            name: 'Threatening letter',
            evidence: true,
            description: testCaseFile().items.letter.description,
            image: null,
          },
          {
            code: 'key',
            name: 'Brass key',
            evidence: false,
            description: null,
            image: null,
          },
          {
            code: 'knife',
            name: 'Knife',
            evidence: true,
            description: testCaseFile().items.knife.description,
            image: null,
          },
        ],
        history: [
          {
            number: 1,
            phase: 'INVESTIGATION',
            playerText: 'I open the door.',
            narration: 'It creaks.',
            aiGenerated: true,
            result: open.result,
          },
          {
            number: 2,
            phase: 'INVESTIGATION',
            playerText: 'I look around.',
            narration: 'Dust everywhere.',
            aiGenerated: true,
            result: null,
          },
          {
            number: 3,
            phase: 'RESOLUTION',
            playerText: 'The letter proves it.',
            narration: 'The judge nods.',
            aiGenerated: true,
            result: null,
          },
        ],
        ending: { code: 'acquitted', outcome: 'WIN', text: ending.text },
        startedAt: stored.startedAt.toISOString(),
        finishedAt: stored.finishedAt!.toISOString(),
      });
      expectNoSecret(res.body, kase);
      expect(JSON.stringify(res.body)).not.toContain('sprained ankle');
    });

    it('ENG-043: blocked is true once MAX_UNUSABLE_ANSWERS_PER_GAME is reached, and the game stays readable', async () => {
      const { user, token } = await signedIn();
      const below = await game(user, { unusableAnswers: MAX_UNUSABLE - 1 });
      const at = await game(user, { unusableAnswers: MAX_UNUSABLE });
      expect(
        (await get(token, `/api/games/${below.id}`).expect(200)).body.blocked,
      ).toBe(false);
      expect(
        (await get(token, `/api/games/${at.id}`).expect(200)).body.blocked,
      ).toBe(true);
    });

    it('CASE-037: a game of a retired case can still be read', async () => {
      const { user, token } = await signedIn();
      const retired = await retiredCase();
      const g = await game(user, {}, retired);
      const res = await get(token, `/api/games/${g.id}`).expect(200);
      expect(res.body.case).toEqual(caseViewOf(retired));
    });

    it("API-005, ENG-020: malformed, unknown and other players' ids all give 404 NOT_FOUND", async () => {
      const { token } = await signedIn();
      const other = await player();
      const foreign = await game(other);
      for (const id of [
        'not-a-uuid',
        '123',
        `${randomUUID()}x`,
        randomUUID(),
        foreign.id,
      ]) {
        expectNotFound(await get(token, `/api/games/${id}`));
      }
    });

    it('API-002: needs a token', async () => {
      const user = await player();
      const g = await game(user);
      await request(server()).get(`/api/games/${g.id}`).expect(401);
    });
  });
});

describe('E4 rate limit of POST /api/games (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp({ ...NO_LIMITS, games: { limit: 2, ttl: 60_000 } });
  });

  afterAll(async () => {
    await app.close();
  });

  it('API-012: above the limit of the games group, 429 TOO_MANY_REQUESTS; rejected requests count too', async () => {
    const user = await player({ role: 'ADMINISTRATOR' });
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    const token = login.body.accessToken as string;
    const post = (caseId: string) =>
      request(app.getHttpServer())
        .post('/api/games')
        .set('Authorization', `Bearer ${token}`)
        .send({ caseId });

    // A rejected request (unknown case) counts (API-012).
    await post(`unknown-${randomUUID()}`).expect(404);
    await post(kase.id).expect(201);
    const res = await post(kase.id).expect(429);
    expect(res.body.code).toBe('TOO_MANY_REQUESTS');
    expect(await prisma.game.count({ where: { userId: user.id } })).toBe(1);
    // Reading routes are not limited (API-012: every other route, no limit).
    for (let i = 0; i < 3; i += 1) {
      await request(app.getHttpServer())
        .get('/api/games')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
    }
  });
});
