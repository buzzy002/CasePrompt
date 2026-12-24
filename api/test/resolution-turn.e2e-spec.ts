// End-to-end tests of step E8: the resolution turn (section 1.4, API-023), with
// FakeProvider.queue (AI-062). Each test creates its own users and case with unique
// ids and deletes only those rows: shared tables are never truncated.
import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  AiCreditError,
  AiTimeoutError,
  AiUnavailableError,
  AiUnusableAnswerError,
} from '../src/ai/ai.errors.js';
import { AiProvider, type AiUsage } from '../src/ai/ai.provider.js';
import {
  FAKE_RESOLUTION_NARRATION,
  FakeProvider,
  type JsonValue,
} from '../src/ai/fake.provider.js';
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
  createTurn,
  createUser,
  type CreatedCase,
  deleteTestRows,
  emptyTestRows,
  type GameOverrides,
  type StoredGame,
  TEST_PASSWORD,
  type TestRows,
  testConfig,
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
  vi.restoreAllMocks();
  // The call log keeps its rows when a user is deleted (SetNull): delete them first.
  const calls = await prisma.aiCall.findMany({
    where: { userId: { in: rows.users } },
    select: { id: true },
  });
  rows.aiCalls.push(...calls.map((call) => call.id));
  await deleteTestRows(prisma, rows);
});

/** A usage with a cost, as OpenRouter reports it (AI-045). */
function usage(overrides: Partial<AiUsage> = {}): AiUsage {
  return {
    model: 'test-model',
    tokensIn: 1200,
    tokensOut: 150,
    costUsd: 0.000135,
    durationMs: 840,
    ...overrides,
  };
}

/** A failure before any answer: no tokens and no cost (AI-045). */
function noAnswer(): AiUsage {
  return usage({ tokensIn: null, tokensOut: null, costUsd: null });
}

/** A resolution answer (AI-043); every field can be changed. */
function answer(overrides: Record<string, JsonValue> = {}): JsonValue {
  return {
    ending: null,
    narration: 'The judge asks for proof.',
    ...overrides,
  };
}

/** The texts of the test case's endings (test-case.json). */
const CONVICTED_TEXT =
  'The judge is not convinced. Your client is found guilty.';
const ACQUITTED_TEXT =
  'The judge reads the letter twice, then dismisses the charges. Your client walks out free.';

/** The done actions that give the key, the knife and the letter. */
const WITH_LETTER = ['search_drawer', 'open_door', 'open_chest'];

describe('E8 resolution turn (e2e)', () => {
  let app: NestExpressApplication;
  let fake: FakeProvider;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    app = await createApp();
    fake = app.get(AiProvider) as FakeProvider;
    expect(fake).toBeInstanceOf(FakeProvider); // AI_PROVIDER=fake (AI-060)
  });

  afterAll(async () => {
    await app.close();
  });

  async function player(role: 'PLAYER' | 'ADMINISTRATOR' = 'PLAYER') {
    const row = await createUser(prisma, { role });
    rows.users.push(row.id);
    return row;
  }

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

  /** A game at the trial, unless told otherwise. */
  function game(user: { id: string }, overrides: GameOverrides = {}) {
    return createGame(prisma, user, kase, {
      phase: 'RESOLUTION',
      ...overrides,
    });
  }

  function play(token: string, gameId: string, body: unknown) {
    return request(server())
      .post(`/api/games/${gameId}/resolution/turns`)
      .set('Authorization', `Bearer ${token}`)
      .send(body as object);
  }

  /** Answers the next model call with a result of our own, through the fake. */
  function answerNext(result: JsonValue, callUsage: AiUsage = usage()) {
    return vi.spyOn(fake, 'call').mockResolvedValueOnce({
      answer: result,
      usage: callUsage,
      httpStatus: 200,
    });
  }

  function gameRow(gameId: string) {
    return prisma.game.findUniqueOrThrow({ where: { id: gameId } });
  }

  function callsOf(gameId: string) {
    return prisma.aiCall.findMany({
      where: { gameId },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** What a failed turn MUST leave unchanged (ENG-040), apart from unusableAnswers. */
  async function snapshot(gameId: string) {
    const g = await prisma.game.findUniqueOrThrow({
      where: { id: gameId },
      include: {
        done: true,
        items: true,
        conditions: { orderBy: { position: 'asc' } },
        turns: true,
      },
    });
    const { unusableAnswers: _count, turnStartedAt: _lock, ...state } = g;
    return state;
  }

  describe('success', () => {
    it('ENG-076, ENG-077, DATA-021: a reply without an ending uses one turn, stores a Turn without action and leaves the trial open', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, { done: ['search_drawer'], actionsLeft: 3 });
      const before = await assertGameInvariants(prisma, g.id);
      const limit = config.constants.RESOLUTION_TURN_LIMIT;
      answerNext(answer({ narration: '  "Go on," says the judge.  ' }));

      const res = await play(token, g.id, {
        text: '  The knife was planted.  ',
      }).expect(200);

      // 5.3: exactly the TurnResult, no other field (ENG-061).
      expect(res.body).toEqual({
        turn: {
          number: 1,
          phase: 'RESOLUTION',
          playerText: 'The knife was planted.',
          narration: '"Go on," says the judge.',
          aiGenerated: true,
          result: null,
        },
        itemsGained: [],
        game: {
          phase: 'RESOLUTION',
          actionsLeft: 3,
          resolutionTurnsLeft: limit - 1,
        },
        ending: null,
      });

      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: g.id },
        include: { turns: true },
      });
      expect(stored).toMatchObject({
        phase: 'RESOLUTION',
        actionsLeft: 3,
        resolutionTurnsLeft: limit - 1,
        endingId: null,
        finishedAt: null,
        turnStartedAt: null, // DATA-009
      });
      expect(stored.turns).toHaveLength(1);
      expect(stored.turns[0]).toMatchObject({
        number: 1,
        phase: 'RESOLUTION',
        playerText: 'The knife was planted.', // ENG-021: as typed, trimmed
        narration: '"Go on," says the judge.',
        actionId: null,
      });
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-012, ENG-076, ENG-077: an ending chosen before the final turn finishes the game and is returned', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, { done: WITH_LETTER });
      const before = await assertGameInvariants(prisma, g.id);
      const limit = config.constants.RESOLUTION_TURN_LIMIT;
      answerNext(answer({ ending: 'acquitted' }));
      const started = Date.now();

      const res = await play(token, g.id, {
        text: 'The letter proves the motive.',
      }).expect(200);

      expect(res.body.game).toEqual({
        phase: 'FINISHED',
        actionsLeft: g.actionsLeft,
        resolutionTurnsLeft: limit - 1,
      });
      // ENG-061, 5.3: code, outcome and text only, never `ai_hint`.
      expect(res.body.ending).toEqual({
        code: 'acquitted',
        outcome: 'WIN',
        text: ACQUITTED_TEXT,
      });
      expect(res.body.itemsGained).toEqual([]);

      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: g.id },
        include: { ending: true, turns: true },
      });
      expect(stored.phase).toBe('FINISHED');
      expect(stored.resolutionTurnsLeft).toBe(limit - 1);
      expect(stored.ending?.code).toBe('acquitted');
      expect(stored.finishedAt!.getTime()).toBeGreaterThanOrEqual(started);
      expect(stored.finishedAt!.getTime()).toBeLessThanOrEqual(Date.now());
      expect(stored.turnStartedAt).toBeNull();
      // DATA-021: the last turn belongs to the resolution, never to FINISHED.
      expect(stored.turns.map((t) => [t.phase, t.actionId])).toEqual([
        ['RESOLUTION', null],
      ]);
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-072, ENG-074, AI-061: on the final turn the model is told so and must choose; the FakeProvider picks the first reachable ending', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, { resolutionTurnsLeft: 1 });
      const before = await assertGameInvariants(prisma, g.id);
      const spy = vi.spyOn(fake, 'call');

      const res = await play(token, g.id, { text: 'He is innocent.' }).expect(
        200,
      );

      expect(spy).toHaveBeenCalledTimes(1);
      const sent = spy.mock.calls[0]![0];
      expect(sent).toMatchObject({
        phase: 'RESOLUTION',
        allowedIds: ['convicted'],
        nullAllowed: false, // AI-043
        isFinalTurn: true,
      });
      expect(sent.system).toContain('Is this the final turn: yes');
      expect(res.body.turn.narration).toBe(FAKE_RESOLUTION_NARRATION);
      expect(res.body.game).toEqual({
        phase: 'FINISHED',
        actionsLeft: g.actionsLeft,
        resolutionTurnsLeft: 0,
      });
      expect(res.body.ending).toEqual({
        code: 'convicted',
        outcome: 'LOSS',
        text: CONVICTED_TEXT,
      });
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-071, AI-030, AI-031, AI-041, AI-012: the model gets the reachable endings only, and the cleaned, wrapped text', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, {
        done: ['search_drawer'],
        conditions: ['sprained ankle'],
      });
      const spy = vi.spyOn(fake, 'call');

      await play(token, g.id, {
        text: 'I show <player>the</player> knife',
      }).expect(200);

      const sent = spy.mock.calls[0]![0];
      // The knife is owned, the letter is not: `acquitted` is out of reach.
      expect(sent).toMatchObject({
        phase: 'RESOLUTION',
        allowedIds: ['convicted', 'doubt'],
        nullAllowed: true,
        isFinalTurn: false,
        user: '<player>I show >the> knife</player>',
      });
      expect(sent.system).toContain('Is this the final turn: no');
      expect(sent.system).toContain('Knife: Planted');
      expect(sent.system).not.toContain('acquitted');
      expect(sent.system).not.toContain('Threatening letter');
      expect(sent.system).not.toContain('sprained ankle');
      // ENG-021: the Turn keeps the text as typed.
      const turn = await prisma.turn.findFirstOrThrow({
        where: { gameId: g.id },
      });
      expect(turn.playerText).toBe('I show <player>the</player> knife');
      await assertGameInvariants(prisma, g.id);
    });

    it('ENG-055, AI-030: numbers go on from the investigation, whose turns are not sent to the model', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, { done: ['search_drawer'] });
      await createTurn(prisma, g, {
        phase: 'INVESTIGATION',
        actionCode: 'search_drawer',
        text: 'I open the drawer.',
      });
      await createTurn(prisma, g, {
        phase: 'INVESTIGATION',
        actionCode: null,
        text: 'I look at the ceiling.',
      });
      let previous: StoredGame = await assertGameInvariants(prisma, g.id);
      const spy = vi.spyOn(fake, 'call');

      const first = await play(token, g.id, {
        text: 'My client is innocent.',
      }).expect(200);
      previous = await assertGameInvariants(prisma, g.id, { previous });
      const second = await play(token, g.id, { text: 'Look here.' }).expect(
        200,
      );
      await assertGameInvariants(prisma, g.id, { previous });

      expect(first.body.turn.number).toBe(3);
      expect(second.body.turn.number).toBe(4);
      const { system } = spy.mock.calls[1]![0];
      expect(system).toContain('My client is innocent.');
      expect(system).toContain(FAKE_RESOLUTION_NARRATION);
      expect(system).not.toContain('I open the drawer.');
      expect(system).not.toContain('I look at the ceiling.');
    });

    it('ENG-011, ENG-013, ENG-072, ENG-076: a whole trial, from "Go to trial" to the last turn, then every turn is refused with GAME_FINISHED', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, {
        phase: 'INVESTIGATION',
        done: ['search_drawer'],
      });
      let previous: StoredGame = await assertGameInvariants(prisma, g.id);
      const limit = config.constants.RESOLUTION_TURN_LIMIT;
      const spy = vi.spyOn(fake, 'call');
      const auth = { Authorization: `Bearer ${token}` };

      await request(server())
        .post(`/api/games/${g.id}/resolution`)
        .set(auth)
        .expect(200);
      for (let left = limit - 1; left >= 0; left--) {
        const res = await play(token, g.id, { text: 'I argue.' }).expect(200);
        previous = await assertGameInvariants(prisma, g.id, { previous });
        expect(res.body.game).toEqual({
          phase: left === 0 ? 'FINISHED' : 'RESOLUTION',
          actionsLeft: g.actionsLeft,
          resolutionTurnsLeft: left,
        });
        // 5.3: `ending` only on the turn that finished the game.
        expect(res.body.ending?.code ?? null).toBe(
          left === 0 ? 'convicted' : null,
        );
      }
      expect(spy.mock.calls.map(([sent]) => sent.isFinalTurn)).toEqual(
        Array.from({ length: limit }, (_, i) => i === limit - 1),
      );
      expect(await callsOf(g.id)).toHaveLength(limit);

      // ENG-013: FINISHED is terminal, for both kinds of turn, without a model call.
      const before = await snapshot(g.id);
      spy.mockClear();
      for (const path of ['resolution/turns', 'investigation/turns']) {
        await request(server())
          .post(`/api/games/${g.id}/${path}`)
          .set(auth)
          .send({ text: 'One more thing.' })
          .expect(409)
          .expect((r) => expect(r.body.code).toBe('GAME_FINISHED'));
      }
      expect(spy).not.toHaveBeenCalled();
      expect(await snapshot(g.id)).toEqual(before);

      // ENG-081, ENG-091: the finished game stays readable, with its ending.
      const view = await request(server())
        .get(`/api/games/${g.id}`)
        .set(auth)
        .expect(200);
      expect(view.body).toMatchObject({
        phase: 'FINISHED',
        ending: { code: 'convicted', outcome: 'LOSS', text: CONVICTED_TEXT },
      });
      expect(view.body.history).toHaveLength(limit);
    });

    it("DATA-005: the ending is the one of the game's own case, not of another case with the same codes", async () => {
      const { user, token } = await signedIn();
      // A second case with the same ending codes, created after `kase`.
      const other = await createCase(prisma);
      rows.cases.push(other.id);
      const g = await createGame(prisma, user, other, { phase: 'RESOLUTION' });
      const before = await assertGameInvariants(prisma, g.id);
      answerNext(answer({ ending: 'convicted' }));

      await play(token, g.id, { text: 'I give up.' }).expect(200);

      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: g.id },
        include: { ending: true },
      });
      expect(stored.ending).toMatchObject({
        code: 'convicted',
        caseId: other.id,
      });
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('OPS-010, DATA-021: one AiCall row in the RESOLUTION phase, even for the turn that finishes the game', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      answerNext(
        answer({ ending: 'convicted' }),
        usage({ model: 'provider/answering-model' }),
      );

      await play(token, g.id, { text: 'I give up.' }).expect(200);

      const calls = await callsOf(g.id);
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({
        userId: user.id,
        phase: 'RESOLUTION',
        model: 'provider/answering-model',
        tokensIn: 1200,
        tokensOut: 150,
        success: true,
        failureKind: null,
        httpStatus: 200,
        simulated: false,
      });
    });
  });

  describe('failures (ENG-075)', () => {
    const cases = [
      {
        kind: 'TIMEOUT',
        error: () => new AiTimeoutError(noAnswer(), 408),
        status: 504,
        code: 'AI_TIMEOUT',
      },
      {
        kind: 'UNAVAILABLE',
        error: () => new AiUnavailableError(noAnswer(), 503),
        status: 503,
        code: 'AI_UNAVAILABLE',
      },
      {
        kind: 'CREDIT_EXHAUSTED',
        error: () => new AiCreditError(noAnswer(), 402),
        status: 503,
        code: 'AI_CREDIT_EXHAUSTED',
      },
      {
        kind: 'UNUSABLE',
        error: () => new AiUnusableAnswerError(usage(), 200, 42),
        status: 502,
        code: 'AI_UNUSABLE',
      },
    ] as const;

    for (const failure of cases) {
      it(`ENG-075, ENG-040 to ENG-042: ${failure.kind} gives ${failure.status} ${failure.code}, uses no turn and logs one failed row`, async () => {
        const { user, token } = await signedIn();
        const g = await game(user, { done: ['search_drawer'] });
        const before = await snapshot(g.id);
        const previous = await assertGameInvariants(prisma, g.id);
        fake.queue(failure.error());

        const res = await play(token, g.id, { text: 'I argue.' }).expect(
          failure.status,
        );

        // API-010, AI-052: a fixed message, nothing from the provider.
        expect(res.body).toEqual({
          statusCode: failure.status,
          code: failure.code,
          message: expect.any(String),
        });
        expect(await snapshot(g.id)).toEqual(before);
        const after = await gameRow(g.id);
        expect(after.turnStartedAt).toBeNull(); // DATA-009
        // ENG-042: only a real unusable answer is counted.
        expect(after.unusableAnswers).toBe(failure.kind === 'UNUSABLE' ? 1 : 0);
        const calls = await callsOf(g.id);
        expect(calls).toHaveLength(1);
        expect(calls[0]).toMatchObject({
          phase: 'RESOLUTION',
          success: false,
          failureKind: failure.kind,
        });
        await assertGameInvariants(prisma, g.id, { previous });
      });
    }

    const brokenRules: [string, JsonValue, GameOverrides?][] = [
      ['ENG-073: not the response schema', { narration: 'Only a narration.' }],
      ['ENG-073, AI-043: a third key', answer({ action: null })],
      [
        'ENG-073: an ending of the case that is not reachable',
        answer({ ending: 'acquitted' }),
      ],
      [
        'ENG-073: an id that is not an ending of the case',
        answer({ ending: 'knife' }),
      ],
      ['ENG-073, ENG-035: an empty narration', answer({ narration: '  ' })],
      [
        'ENG-074: no ending on the final turn',
        answer(),
        { resolutionTurnsLeft: 1 },
      ],
      [
        'ENG-073: an unreachable ending on the final turn',
        answer({ ending: 'acquitted' }),
        { resolutionTurnsLeft: 1 },
      ],
    ];

    for (const [rule, broken, overrides] of brokenRules) {
      it(`AI-002, ${rule} is an unusable answer: 502, counted, logged as UNUSABLE`, async () => {
        const { user, token } = await signedIn();
        const g = await game(user, overrides);
        const before = await snapshot(g.id);
        const previous = await assertGameInvariants(prisma, g.id);
        answerNext(broken);

        await play(token, g.id, { text: 'I try something.' })
          .expect(502)
          .expect((r) => expect(r.body.code).toBe('AI_UNUSABLE'));

        expect(await snapshot(g.id)).toEqual(before);
        expect((await gameRow(g.id)).unusableAnswers).toBe(1);
        const [call] = await callsOf(g.id);
        // The provider answered, and its answer was used for nothing.
        expect(call).toMatchObject({
          success: false,
          failureKind: 'UNUSABLE',
          httpStatus: 200,
          tokensIn: 1200,
        });
        await assertGameInvariants(prisma, g.id, { previous });
      });
    }

    it('ENG-074: after an unusable final answer the turn is still final, and the next answer can end the game', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, { resolutionTurnsLeft: 1 });
      const previous = await assertGameInvariants(prisma, g.id);
      const spy = answerNext(answer());

      await play(token, g.id, { text: 'I argue.' }).expect(502);
      const res = await play(token, g.id, { text: 'I argue again.' }).expect(
        200,
      );

      expect(spy.mock.calls.map(([sent]) => sent.isFinalTurn)).toEqual([
        true,
        true,
      ]);
      expect(res.body.turn.number).toBe(1); // ENG-055: a failure has no number
      expect(res.body.ending.code).toBe('convicted');
      await assertGameInvariants(prisma, g.id, { previous });
    });

    it('ENG-075, ENG-043: the answer that reaches MAX_UNUSABLE_ANSWERS_PER_GAME blocks the trial, and the next request makes no model call', async () => {
      const { user, token } = await signedIn();
      const max = config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME;
      const g = await game(user, { unusableAnswers: max - 1 });
      fake.queue(new AiUnusableAnswerError(usage(), 200));

      await play(token, g.id, { text: 'Try again.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('GAME_BLOCKED'));
      expect((await gameRow(g.id)).unusableAnswers).toBe(max);

      const spy = vi.spyOn(fake, 'call');
      await play(token, g.id, { text: 'And again.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('GAME_BLOCKED'));
      expect(spy).not.toHaveBeenCalled();
      // OPS-012: no attempt, no row.
      expect(await callsOf(g.id)).toHaveLength(1);
      await assertGameInvariants(prisma, g.id);
    });

    it('ENG-044, ENG-076: a failure in the middle of the transaction gives 500 and rolls everything back, keeping the AiCall row with success = true', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const before = await snapshot(g.id);
      // The ending row disappears while the model answers: the Game row is already
      // written when the transaction looks for it.
      const ending = kase.endings.find((e) => e.code === 'convicted')!;
      vi.spyOn(fake, 'call').mockImplementationOnce(async () => {
        await prisma.ending.update({
          where: { id: ending.id },
          data: { code: 'renamed' },
        });
        return { answer: answer({ ending: 'convicted' }), usage: usage() };
      });

      const res = await play(token, g.id, { text: 'I give up.' }).expect(500);

      // API-011: no internal message in the response.
      expect(res.body).toEqual({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: expect.any(String),
      });
      expect(await snapshot(g.id)).toEqual(before);
      const after = await gameRow(g.id);
      expect(after.turnStartedAt).toBeNull();
      expect(after.unusableAnswers).toBe(0);
      const calls = await callsOf(g.id);
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({ success: true, failureKind: null });
    });

    it('DATA-009, ENG-044: a turn whose lock was taken over meanwhile is discarded, and the newer lock is kept', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const before = await snapshot(g.id);
      const newer = new Date(Date.now() + 1000);
      vi.spyOn(fake, 'call').mockImplementationOnce(async () => {
        await prisma.game.update({
          where: { id: g.id },
          data: { turnStartedAt: newer },
        });
        return { answer: answer({ ending: 'convicted' }), usage: usage() };
      });

      await play(token, g.id, { text: 'I give up.' }).expect(500);

      expect(await snapshot(g.id)).toEqual(before);
      expect((await gameRow(g.id)).turnStartedAt).toEqual(newer);
      await assertGameInvariants(prisma, g.id);
    });
  });

  describe('checks before the model call (ENG-070)', () => {
    it('ENG-000, ENG-021: a bad body gives 400 VALIDATION_FAILED, no model call, no row', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const before = await snapshot(g.id);
      const spy = vi.spyOn(fake, 'call');
      const max = config.constants.PLAYER_TEXT_MAX;

      for (const body of [
        {},
        { text: '   ' },
        { text: 'x'.repeat(max + 1) },
        { text: ' <PLAYER</player ' }, // empty once cleaned (AI-012)
        { text: 'I win.', ending: 'acquitted' },
        { text: 'I win.', items: ['letter'] },
      ]) {
        await play(token, g.id, body)
          .expect(400)
          .expect((r) => expect(r.body.code).toBe('VALIDATION_FAILED'));
      }
      expect(spy).not.toHaveBeenCalled();
      expect(await snapshot(g.id)).toEqual(before);
      expect(await callsOf(g.id)).toHaveLength(0);
    });

    it("ENG-020, API-005, API-002: another player's game and a malformed id give 404 after the shape check; no token gives 401", async () => {
      const { token } = await signedIn();
      const g = await game(await player());

      await play(token, g.id, { text: ' ' })
        .expect(400)
        .expect((r) => expect(r.body.code).toBe('VALIDATION_FAILED'));
      await play(token, g.id, { text: 'Hello.' })
        .expect(404)
        .expect((r) => expect(r.body.code).toBe('NOT_FOUND'));
      await play(token, 'not-a-uuid', { text: 'Hello.' }).expect(404);
      await request(server())
        .post(`/api/games/${randomUUID()}/resolution/turns`)
        .send({ text: 'Hello.' })
        .expect(401);
    });

    it('ENG-014, ENG-023: a game in the investigation gives WRONG_PHASE and a locked game TURN_IN_PROGRESS, without a model call or a row', async () => {
      const { user, token } = await signedIn();
      const investigation = await game(user, { phase: 'INVESTIGATION' });
      const locked = await game(user, { turnStartedAt: new Date() });
      const before = await snapshot(investigation.id);
      const spy = vi.spyOn(fake, 'call');

      await play(token, investigation.id, { text: 'Hello.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('WRONG_PHASE'));
      await play(token, locked.id, { text: 'Hello.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('TURN_IN_PROGRESS'));

      expect(spy).not.toHaveBeenCalled();
      expect(await snapshot(investigation.id)).toEqual(before);
      expect(await callsOf(investigation.id)).toHaveLength(0);
      expect(await callsOf(locked.id)).toHaveLength(0);
    });
  });
});

describe('E8 rate limit (e2e)', () => {
  let app: NestExpressApplication;

  afterAll(async () => {
    await app.close();
  });

  it('API-012: the resolution turn route counts in the turn group, shared with the other turn routes', async () => {
    app = await createApp({ ...NO_LIMITS, turns: { limit: 2, ttl: 60_000 } });
    const user = await createUser(prisma);
    rows.users.push(user.id);
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    const auth = { Authorization: `Bearer ${login.body.accessToken}` };
    const g = await createGame(prisma, user, kase);

    await request(app.getHttpServer())
      .post(`/api/games/${g.id}/resolution`)
      .set(auth)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/games/${g.id}/resolution/turns`)
      .set(auth)
      .send({ text: 'Hello.' })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/games/${g.id}/resolution/turns`)
      .set(auth)
      .send({ text: 'Hello again.' })
      .expect(429)
      .expect((r) => expect(r.body.code).toBe('TOO_MANY_REQUESTS'));
    await assertGameInvariants(prisma, g.id);
  });
});
