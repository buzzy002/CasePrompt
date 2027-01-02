// End-to-end tests of step E5: the checks of section 1.3, the turn lock (ENG-023,
// DATA-009) and "Go to trial" (ENG-015, API-024), plus the game state repository
// used by the turn steps. Each test creates its own users and case with unique ids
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
import { AppException } from '../src/common/errors.js';
import type { AppConfig } from '../src/config/config.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { GameStateRepository } from '../src/games/game-state.repository.js';
import { TurnGuardService } from '../src/games/turn-guard.service.js';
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
  TEST_PASSWORD,
  type TestRows,
  testConfig,
  testCaseFile,
} from './factories/index.js';

let config: AppConfig;
let prisma: PrismaClient;
let rows: TestRows;
let kase: CreatedCase;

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
  config = testConfig();
  prisma = createTestPrisma(config);
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  rows = emptyTestRows();
  kase = await createCase(prisma);
  rows.cases.push(kase.id);
});

afterEach(async () => {
  await deleteTestRows(prisma, rows);
});

async function player() {
  const row = await createUser(prisma);
  rows.users.push(row.id);
  return row;
}

function game(user: { id: string }, overrides: GameOverrides = {}) {
  return createGame(prisma, user, kase, overrides);
}

function lockOf(gameId: string) {
  return prisma.game
    .findUniqueOrThrow({ where: { id: gameId } })
    .then((g) => g.turnStartedAt);
}

/** A lock older than AI_TIMEOUT_MS + TURN_LOCK_MARGIN_MS: abandoned (DATA-009). */
function abandonedLock(): Date {
  const { AI_TIMEOUT_MS, TURN_LOCK_MARGIN_MS } = config.constants;
  return new Date(Date.now() - AI_TIMEOUT_MS - TURN_LOCK_MARGIN_MS - 1000);
}

describe('E5 "Go to trial" (e2e)', () => {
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

  async function signedIn() {
    const user = await player();
    return { user, token: await tokenOf(user) };
  }

  function goToTrial(token: string, gameId: string, body?: object) {
    const req = request(server())
      .post(`/api/games/${gameId}/resolution`)
      .set('Authorization', `Bearer ${token}`);
    return body === undefined ? req : req.send(body);
  }

  it('ENG-015, API-024: moves the game to RESOLUTION, actionsLeft unchanged, no Turn, returns its GameView', async () => {
    const { user, token } = await signedIn();
    const g = await game(user, { done: ['search_drawer'] });
    await createTurn(prisma, g, { actionCode: 'search_drawer' });
    const before = await prisma.game.findUniqueOrThrow({ where: { id: g.id } });

    const res = await goToTrial(token, g.id).expect(200);

    const after = await prisma.game.findUniqueOrThrow({ where: { id: g.id } });
    expect(after.phase).toBe('RESOLUTION');
    expect(after.actionsLeft).toBe(before.actionsLeft);
    expect(after.resolutionTurnsLeft).toBe(before.resolutionTurnsLeft);
    expect(after.turnStartedAt).toBeNull();
    expect(await prisma.turn.count({ where: { gameId: g.id } })).toBe(1);
    expect(res.body).toEqual({
      id: g.id,
      case: {
        id: kase.id,
        title: kase.title,
        side: kase.side,
        actionLimit: kase.actionLimit,
        intro: kase.intro,
        sceneImage: kase.sceneImage,
        resolutionCharacter: kase.resolutionCharacter,
        resolutionImage: kase.resolutionImage,
      },
      phase: 'RESOLUTION',
      actionsLeft: before.actionsLeft,
      resolutionTurnsLeft: before.resolutionTurnsLeft,
      playerTextMax: config.constants.PLAYER_TEXT_MAX,
      blocked: false,
      evidenceFile: [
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
        expect.objectContaining({
          number: 1,
          aiGenerated: true,
          result: 'In the drawer: a small brass key and a knife.',
        }),
      ],
      ending: null,
      startedAt: before.startedAt.toISOString(),
      finishedAt: null,
    });
    await assertGameInvariants(prisma, g.id);
  });

  it('API-003: accepts an empty body or {}', async () => {
    const { user, token } = await signedIn();
    const g1 = await game(user);
    const g2 = await game(user);
    await goToTrial(token, g1.id).expect(200);
    await goToTrial(token, g2.id, {}).expect(200);
  });

  it('API-003: a body with any field gives 400 VALIDATION_FAILED and changes nothing', async () => {
    const { user, token } = await signedIn();
    const g = await game(user);
    const res = await goToTrial(token, g.id, { text: 'hi' }).expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(
      (await prisma.game.findUniqueOrThrow({ where: { id: g.id } })).phase,
    ).toBe('INVESTIGATION');
  });

  it('API-002: no token gives 401 UNAUTHENTICATED', async () => {
    const user = await player();
    const g = await game(user);
    const res = await request(server())
      .post(`/api/games/${g.id}/resolution`)
      .expect(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it("API-005, ENG-020: malformed, unknown and other players' game ids all give 404 NOT_FOUND", async () => {
    const { token } = await signedIn();
    const other = await player();
    const foreign = await game(other);
    for (const id of [
      'not-a-uuid',
      '00000000-0000-4000-8000-000000000000',
      foreign.id,
    ]) {
      const res = await goToTrial(token, id).expect(404);
      expect(res.body).toEqual({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: expect.any(String),
      });
    }
    expect(
      (await prisma.game.findUniqueOrThrow({ where: { id: foreign.id } }))
        .phase,
    ).toBe('INVESTIGATION');
  });

  it('ENG-013: a finished game gives 409 GAME_FINISHED', async () => {
    const { user, token } = await signedIn();
    const g = await game(user, { phase: 'FINISHED', ending: 'convicted' });
    const res = await goToTrial(token, g.id).expect(409);
    expect(res.body.code).toBe('GAME_FINISHED');
    expect(await lockOf(g.id)).toBeNull();
  });

  it('ENG-014, API-024: a game already in the resolution gives 409 WRONG_PHASE', async () => {
    const { user, token } = await signedIn();
    const g = await game(user, { phase: 'RESOLUTION' });
    const res = await goToTrial(token, g.id).expect(409);
    expect(res.body.code).toBe('WRONG_PHASE');
    expect(await lockOf(g.id)).toBeNull();
  });

  it('ENG-015, ENG-043: a blocked investigation cannot go to trial (409 GAME_BLOCKED)', async () => {
    const { user, token } = await signedIn();
    const g = await game(user, {
      unusableAnswers: config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME,
    });
    const res = await goToTrial(token, g.id).expect(409);
    expect(res.body.code).toBe('GAME_BLOCKED');
    const after = await prisma.game.findUniqueOrThrow({ where: { id: g.id } });
    expect(after.phase).toBe('INVESTIGATION');
    expect(after.turnStartedAt).toBeNull();
  });

  it('ENG-023: a game whose lock is held gives 409 TURN_IN_PROGRESS and keeps the lock', async () => {
    const { user, token } = await signedIn();
    const held = new Date();
    const g = await game(user, { turnStartedAt: held });
    const res = await goToTrial(token, g.id).expect(409);
    expect(res.body.code).toBe('TURN_IN_PROGRESS');
    expect((await lockOf(g.id))?.getTime()).toBe(held.getTime());
    expect(
      (await prisma.game.findUniqueOrThrow({ where: { id: g.id } })).phase,
    ).toBe('INVESTIGATION');
  });

  it('DATA-009: a lock older than AI_TIMEOUT_MS + TURN_LOCK_MARGIN_MS is reclaimed', async () => {
    const { user, token } = await signedIn();
    const g = await game(user, { turnStartedAt: abandonedLock() });
    await goToTrial(token, g.id).expect(200);
    expect(await lockOf(g.id)).toBeNull();
  });

  describe('1.3: the order of the checks', () => {
    it("step 4 before 5: another player's locked game gives 404, not TURN_IN_PROGRESS", async () => {
      const { token } = await signedIn();
      const other = await player();
      const g = await game(other, { turnStartedAt: new Date() });
      await goToTrial(token, g.id).expect(404);
    });

    it('step 5 before 6: a locked finished game gives TURN_IN_PROGRESS, not GAME_FINISHED', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, {
        phase: 'FINISHED',
        ending: 'convicted',
        turnStartedAt: new Date(),
      });
      const res = await goToTrial(token, g.id).expect(409);
      expect(res.body.code).toBe('TURN_IN_PROGRESS');
    });

    it('step 6: GAME_FINISHED before GAME_BLOCKED', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, {
        phase: 'FINISHED',
        ending: 'convicted',
        unusableAnswers: config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME,
      });
      const res = await goToTrial(token, g.id).expect(409);
      expect(res.body.code).toBe('GAME_FINISHED');
    });

    it('step 6: WRONG_PHASE before GAME_BLOCKED', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, {
        phase: 'RESOLUTION',
        unusableAnswers: config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME,
      });
      const res = await goToTrial(token, g.id).expect(409);
      expect(res.body.code).toBe('WRONG_PHASE');
    });
  });

  it('ENG-023: two simultaneous early resolutions, exactly one 200; the other is refused and nothing changes twice', async () => {
    const { user, token } = await signedIn();
    const g = await game(user);
    const [a, b] = await Promise.all([
      goToTrial(token, g.id),
      goToTrial(token, g.id),
    ]);
    const statuses = [a.status, b.status].sort((x, y) => x - y);
    expect(statuses).toEqual([200, 409]);
    const refused = a.status === 409 ? a : b;
    // TURN_IN_PROGRESS if it came while the other held the lock, WRONG_PHASE if after.
    expect(['TURN_IN_PROGRESS', 'WRONG_PHASE']).toContain(refused.body.code);
    expect(await lockOf(g.id)).toBeNull();
  });

  it('ENG-023: a request while a turn runs gives TURN_IN_PROGRESS; the lock is released after', async () => {
    const { user, token } = await signedIn();
    const g = await game(user);
    const guard = app.get(TurnGuardService);
    // Made before the turn: the lock is held before the turn's function is called.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const running = guard.withTurnLock(
      user.id,
      g.id,
      'INVESTIGATION',
      () => gate,
    );
    // Wait until the running turn holds the lock.
    for (let i = 0; i < 50 && (await lockOf(g.id)) === null; i++) {
      await new Promise((r) => setTimeout(r, 20));
    }
    const res = await goToTrial(token, g.id).expect(409);
    expect(res.body.code).toBe('TURN_IN_PROGRESS');
    release();
    await running;
    expect(await lockOf(g.id)).toBeNull();
    await goToTrial(token, g.id).expect(200);
  });

  it("API-012: shares the turn group's limit; above it, 429 TOO_MANY_REQUESTS", async () => {
    const limited = await createApp({
      ...NO_LIMITS,
      turns: { limit: 2, ttl: 60_000 },
    });
    try {
      const user = await player();
      const login = await request(limited.getHttpServer())
        .post('/api/auth/login')
        .send({ email: user.email, password: TEST_PASSWORD })
        .expect(200);
      const token = login.body.accessToken as string;
      const g = await game(user);
      const post = () =>
        request(limited.getHttpServer())
          .post(`/api/games/${g.id}/resolution`)
          .set('Authorization', `Bearer ${token}`);
      await post().expect(200);
      // Rejected requests count too (API-012).
      await post().expect(409);
      const res = await post().expect(429);
      expect(res.body.code).toBe('TOO_MANY_REQUESTS');
    } finally {
      await limited.close();
    }
  });
});

describe('TurnGuardService (e2e)', () => {
  let app: NestExpressApplication;
  let guard: TurnGuardService;

  beforeAll(async () => {
    app = await createApp();
    guard = app.get(TurnGuardService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('DATA-009: the lock is released after an exception inside fn', async () => {
    const user = await player();
    const g = await game(user);
    await expect(
      guard.withTurnLock(user.id, g.id, 'INVESTIGATION', async () => {
        expect(await lockOf(g.id)).not.toBeNull();
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await lockOf(g.id)).toBeNull();
  });

  it('1.3 step 6: fn gets the state and case read with the lock held', async () => {
    const user = await player();
    const g = await game(user, {
      done: ['search_drawer'],
      conditions: ['Trust the judge'],
    });
    const context = await guard.withTurnLock(
      user.id,
      g.id,
      'INVESTIGATION',
      async (c) => c,
    );
    expect(context.gameId).toBe(g.id);
    expect(context.caseId).toBe(kase.id);
    expect([...context.state.done]).toEqual(['search_drawer']);
    expect([...context.state.items].sort()).toEqual(['key', 'knife']);
    expect(context.state.conditions).toEqual(['Trust the judge']);
    expect(context.caseData.actions.has('open_door')).toBe(true);
  });

  it('ENG-014: a resolution turn on an investigation game gives WRONG_PHASE and never runs fn', async () => {
    const user = await player();
    const g = await game(user);
    const fn = vi.fn();
    const error: unknown = await guard
      .withTurnLock(user.id, g.id, 'RESOLUTION', fn)
      .catch((e: unknown) => e);
    expect((error as AppException).code).toBe('WRONG_PHASE');
    expect(fn).not.toHaveBeenCalled();
    expect(await lockOf(g.id)).toBeNull();
  });

  it('DATA-009: a turn whose abandoned lock was taken over does not clear the newer lock', async () => {
    const user = await player();
    const g = await game(user);
    const newer = new Date(Date.now() + 60_000);
    await guard.withTurnLock(user.id, g.id, 'INVESTIGATION', async () => {
      // Another process took the lock over as abandoned while this turn ran.
      await prisma.game.update({
        where: { id: g.id },
        data: { turnStartedAt: newer },
      });
    });
    expect((await lockOf(g.id))?.getTime()).toBe(newer.getTime());
  });
});

describe('GameStateRepository (e2e)', () => {
  const repo = new GameStateRepository();

  it('loadCaseData: the case with its relations as case-file ids', async () => {
    const data = await repo.loadCaseData(prisma, kase.id);
    expect(data.title).toBe(kase.title);
    expect([...data.actions.keys()].sort()).toEqual([
      'open_chest',
      'open_door',
      'read_letter',
      'search_drawer',
    ]);
    expect(data.actions.get('open_chest')?.requires).toEqual(['open_door']);
    expect(data.actions.get('read_letter')?.requiresItems).toEqual(['letter']);
    expect(data.actions.get('open_door')?.helpedBy).toEqual(['key']);
    expect(
      [...(data.actions.get('search_drawer')?.gives ?? [])].sort(),
    ).toEqual(['key', 'knife']);
    expect(data.items.get('knife')?.evidence).toBe(true);
    expect(data.endings.get('acquitted')?.requiresItems).toEqual(['letter']);
  });

  it('loadGameState: the state of section 1.1 with case-file ids and conditions in order (DATA-020)', async () => {
    const user = await player();
    const g = await game(user, {
      done: ['search_drawer', 'open_door', 'open_chest'],
      conditions: ['First rule', 'Second rule'],
      unusableAnswers: 2,
    });
    const data = await repo.loadCaseData(prisma, kase.id);
    const state = await repo.loadGameState(prisma, g.id, data);
    expect([...state.done]).toEqual([
      'search_drawer',
      'open_door',
      'open_chest',
    ]);
    expect([...state.items].sort()).toEqual(['key', 'knife', 'letter']);
    expect(state.conditions).toEqual(['First rule', 'Second rule']);
    expect(state.phase).toBe('INVESTIGATION');
    expect(state.actionsLeft).toBe(g.actionsLeft);
    expect(state.resolutionTurnsLeft).toBe(g.resolutionTurnsLeft);
    expect(state.unusableAnswers).toBe(2);
    expect(state.endingId).toBeNull();
  });

  it('loadGameState: a finished game gives its ending id', async () => {
    const user = await player();
    const g = await game(user, { phase: 'FINISHED', ending: 'convicted' });
    const state = await repo.loadGameState(
      prisma,
      g.id,
      await repo.loadCaseData(prisma, kase.id),
    );
    expect(state.endingId).toBe('convicted');
    expect(state.finishedAt).not.toBeNull();
  });

  it('loadHistory: the last turns of one phase, oldest first (AI-014)', async () => {
    const user = await player();
    const g = await game(user);
    for (const text of ['one', 'two', 'three']) {
      await createTurn(prisma, g, { text, narration: `n-${text}` });
    }
    expect(await repo.loadHistory(prisma, g.id, 'INVESTIGATION', 2)).toEqual([
      { playerText: 'two', narration: 'n-two' },
      { playerText: 'three', narration: 'n-three' },
    ]);
    expect(await repo.loadHistory(prisma, g.id, 'RESOLUTION', 5)).toEqual([]);
  });
});
