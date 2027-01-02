// End-to-end tests of step E6: the investigation turn (section 1.3, API-023) and the
// call log (OPS-010 to OPS-012), with FakeProvider.queue (AI-062). Each test creates
// its own users and case with unique ids and deletes only those rows: shared tables
// are never truncated.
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
  FAKE_INVESTIGATION_NARRATION,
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
import { PrismaService } from '../src/prisma/prisma.service.js';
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
  toEur,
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

/** An investigation answer (AI-042); every field can be changed. */
function answer(overrides: Record<string, JsonValue> = {}): JsonValue {
  return {
    action: null,
    new_condition: null,
    removed_condition: null,
    narration: 'You look around the office.',
    ...overrides,
  };
}

describe('E6 investigation turn (e2e)', () => {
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

  function game(user: { id: string }, overrides: GameOverrides = {}) {
    return createGame(prisma, user, kase, overrides);
  }

  function play(token: string, gameId: string, body: unknown) {
    return request(server())
      .post(`/api/games/${gameId}/investigation/turns`)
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
    it('ENG-050, ENG-052, ENG-053, ENG-060: an action with gives adds it, gains its items, stores Turn 1 and returns the TurnResult', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const before = await assertGameInvariants(prisma, g.id);
      answerNext(
        answer({
          action: 'search_drawer',
          narration: '  You open the drawer.  ',
        }),
      );

      const res = await play(token, g.id, {
        text: '  I open the drawer.  ',
      }).expect(200);

      // 5.3: exactly the TurnResult, no other field (ENG-061).
      expect(res.body).toEqual({
        turn: {
          number: 1,
          phase: 'INVESTIGATION',
          playerText: 'I open the drawer.',
          narration: 'You open the drawer.',
          aiGenerated: true,
          result: 'In the drawer: a small brass key and a knife.',
        },
        itemsGained: [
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
        game: {
          phase: 'INVESTIGATION',
          actionsLeft: kase.actionLimit - 1,
          resolutionTurnsLeft: config.constants.RESOLUTION_TURN_LIMIT,
        },
        ending: null,
      });

      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: g.id },
        include: {
          done: { include: { action: true } },
          items: { include: { item: true } },
          turns: { include: { action: true } },
        },
      });
      expect(stored.actionsLeft).toBe(kase.actionLimit - 1);
      expect(stored.turnStartedAt).toBeNull(); // DATA-009
      expect(stored.done.map((d) => d.action.code)).toEqual(['search_drawer']);
      expect(stored.items.map((i) => i.item.code).sort()).toEqual([
        'key',
        'knife',
      ]);
      expect(stored.turns).toHaveLength(1);
      expect(stored.turns[0]).toMatchObject({
        number: 1,
        phase: 'INVESTIGATION',
        playerText: 'I open the drawer.', // ENG-021: as typed, trimmed
        narration: 'You open the drawer.',
      });
      expect(stored.turns[0]!.action?.code).toBe('search_drawer');
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-050: itemsGained holds only the items new this turn', async () => {
      const { user, token } = await signedIn();
      // search_drawer already gave the key that read_letter gives.
      const g = await game(user, {
        done: ['search_drawer', 'open_door', 'open_chest'],
      });
      const before = await assertGameInvariants(prisma, g.id);
      answerNext(answer({ action: 'read_letter' }));

      const res = await play(token, g.id, {
        text: 'I unfold the letter.',
      }).expect(200);

      expect(res.body.itemsGained).toEqual([]);
      expect(res.body.turn.result).toBe(
        'Folded inside the letter: a second brass key, the same as the first.',
      );
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-026, ENG-052, ENG-060: a narration-only turn uses a turn and gains nothing (FakeProvider default, AI-061)', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const before = await assertGameInvariants(prisma, g.id);

      const res = await play(token, g.id, { text: 'I look around.' }).expect(
        200,
      );

      expect(res.body.turn).toEqual({
        number: 1,
        phase: 'INVESTIGATION',
        playerText: 'I look around.',
        narration: FAKE_INVESTIGATION_NARRATION,
        aiGenerated: true,
        result: null,
      });
      expect(res.body.itemsGained).toEqual([]);
      expect(res.body.game.actionsLeft).toBe(kase.actionLimit - 1);
      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: g.id },
        include: { done: true, items: true, turns: true },
      });
      expect(stored.done).toEqual([]);
      expect(stored.items).toEqual([]);
      expect(stored.turns[0]!.actionId).toBeNull();
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-026, AI-041: with no available action the model gets an empty list, and an answer naming an action is refused', async () => {
      const { user, token } = await signedIn();
      // Every action of the test case is done: the available set is empty.
      const g = await game(user, {
        done: ['search_drawer', 'open_door', 'open_chest', 'read_letter'],
      });
      const before = await assertGameInvariants(prisma, g.id);
      const { actionsLeft } = await gameRow(g.id);
      const spy = vi.spyOn(fake, 'call');

      // ENG-026: `action` MUST be null, so an id (even a done one) is unusable.
      answerNext(answer({ action: 'search_drawer' }));
      await play(token, g.id, { text: 'I search the drawer again.' })
        .expect(502)
        .expect((r) => expect(r.body.code).toBe('AI_UNUSABLE'));
      expect(spy.mock.calls[0]![0]).toMatchObject({
        allowedIds: [],
        nullAllowed: true,
      });
      await assertGameInvariants(prisma, g.id, { previous: before });

      // The model can still narrate (FakeProvider default, AI-061).
      const res = await play(token, g.id, { text: 'I sit down.' }).expect(200);
      expect(spy.mock.calls[1]![0]).toMatchObject({
        allowedIds: [],
        nullAllowed: true,
      });
      expect(res.body.turn.result).toBeNull();
      expect(res.body.itemsGained).toEqual([]);
      // ENG-040: the refused answer used no turn; ENG-052: this one does.
      expect(res.body.game.actionsLeft).toBe(actionsLeft - 1);
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it("DATA-005: the action and items are linked to the game's own case, not to another case with the same codes", async () => {
      const { user, token } = await signedIn();
      // A second case with the same action and item codes, created after `kase`.
      const other = await createCase(prisma);
      rows.cases.push(other.id);
      const g = await createGame(prisma, user, other);
      const before = await assertGameInvariants(prisma, g.id);
      answerNext(answer({ action: 'search_drawer' }));

      await play(token, g.id, { text: 'I open the drawer.' }).expect(200);

      const stored = await prisma.game.findUniqueOrThrow({
        where: { id: g.id },
        include: {
          done: { include: { action: true } },
          items: { include: { item: true } },
          turns: { include: { action: true } },
        },
      });
      expect(stored.done.map((d) => d.action.caseId)).toEqual([other.id]);
      expect(stored.items.map((i) => i.item.caseId)).toEqual([
        other.id,
        other.id,
      ]);
      expect(stored.turns[0]!.action?.caseId).toBe(other.id);
      // Nothing of the game points at the first case's rows.
      const kaseIds = new Set([
        ...kase.actions.map((a) => a.id),
        ...kase.items.map((i) => i.id),
      ]);
      expect(stored.done.some((d) => kaseIds.has(d.actionId))).toBe(false);
      expect(stored.items.some((i) => kaseIds.has(i.itemId))).toBe(false);
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-051, DATA-020: a condition is replaced in one turn; the new one gets the highest position plus 1', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, {
        conditions: ['sprained ankle', 'soaked coat'],
      });
      const before = await assertGameInvariants(prisma, g.id);
      answerNext(
        answer({
          removed_condition: ' sprained ankle ',
          new_condition: '  ankle more painful ',
        }),
      );

      await play(token, g.id, { text: 'I limp to the window.' }).expect(200);

      const conditions = await prisma.condition.findMany({
        where: { gameId: g.id },
        orderBy: { position: 'asc' },
      });
      expect(
        conditions.map(({ text, position }) => ({ text, position })),
      ).toEqual([
        { text: 'soaked coat', position: 2 },
        { text: 'ankle more painful', position: 3 },
      ]);
      await assertGameInvariants(prisma, g.id, { previous: before });
    });

    it('ENG-054, ENG-011: the turn that brings actionsLeft to 0 moves the game to RESOLUTION', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, { actionsLeft: 1 });
      const before = await assertGameInvariants(prisma, g.id);

      const res = await play(token, g.id, { text: 'One last look.' }).expect(
        200,
      );

      expect(res.body.game).toEqual({
        phase: 'RESOLUTION',
        actionsLeft: 0,
        resolutionTurnsLeft: config.constants.RESOLUTION_TURN_LIMIT,
      });
      expect(res.body.turn.phase).toBe('INVESTIGATION');
      expect((await gameRow(g.id)).phase).toBe('RESOLUTION');
      await assertGameInvariants(prisma, g.id, { previous: before });
      // ENG-014: the next investigation turn is refused, without a model call.
      const spy = vi.spyOn(fake, 'call');
      await play(token, g.id, { text: 'Again.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('WRONG_PHASE'));
      expect(spy).not.toHaveBeenCalled();
    });

    it('ENG-055: Turn numbers follow the stored turns, across turns of the same game', async () => {
      const { user, token } = await signedIn();
      const g = await game(user, { done: ['search_drawer'] });
      await createTurn(prisma, g, { actionCode: 'search_drawer' });
      await createTurn(prisma, g, { actionCode: null });
      let previous: StoredGame = await assertGameInvariants(prisma, g.id);

      const first = await play(token, g.id, { text: 'Turn three.' }).expect(
        200,
      );
      previous = await assertGameInvariants(prisma, g.id, { previous });
      const second = await play(token, g.id, { text: 'Turn four.' }).expect(
        200,
      );
      await assertGameInvariants(prisma, g.id, { previous });

      expect(first.body.turn.number).toBe(3);
      expect(second.body.turn.number).toBe(4);
    });

    it('CASE-037: a game of a retired case can still be played', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      await prisma.case.update({
        where: { id: kase.id },
        data: { active: false },
      });

      await play(token, g.id, { text: 'I look around.' }).expect(200);
      await assertGameInvariants(prisma, g.id);
    });

    it('ENG-024, ENG-025, AI-041, AI-012: the model gets the available ids only, and the cleaned, wrapped text', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const spy = vi.spyOn(fake, 'call');

      await play(token, g.id, {
        text: 'I read <player>the</player> note',
      }).expect(200);

      expect(spy).toHaveBeenCalledTimes(1);
      const sent = spy.mock.calls[0]![0];
      expect(sent).toMatchObject({
        phase: 'INVESTIGATION',
        allowedIds: ['open_door', 'search_drawer'],
        nullAllowed: true,
        isFinalTurn: false,
        user: '<player>I read >the> note</player>',
      });
      // ENG-021: the Turn keeps the text as typed.
      const turn = await prisma.turn.findFirstOrThrow({
        where: { gameId: g.id },
      });
      expect(turn.playerText).toBe('I read <player>the</player> note');
      await assertGameInvariants(prisma, g.id);
    });

    it('OPS-010, OPS-011, DATA-008, API-006: one AiCall row with the reported usage, costUsd and costEur as Decimals of 8 decimals', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      answerNext(answer(), usage({ model: 'provider/answering-model' }));

      await play(token, g.id, { text: 'I look around.' }).expect(200);

      const calls = await callsOf(g.id);
      expect(calls).toHaveLength(1);
      const call = calls[0]!;
      expect(call).toMatchObject({
        userId: user.id,
        gameId: g.id,
        phase: 'INVESTIGATION',
        model: 'provider/answering-model',
        tokensIn: 1200,
        tokensOut: 150,
        durationMs: 840,
        success: true,
        failureKind: null,
        httpStatus: 200,
        simulated: false,
      });
      expect(call.costUsd?.toFixed(8)).toBe('0.00013500');
      expect(call.costEur?.toFixed(8)).toBe(
        toEur('0.00013500', config.constants.USD_TO_EUR_RATE),
      );
      await assertGameInvariants(prisma, g.id);
    });

    it('DATA-022: an answer without usage leaves tokens and both costs null', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      answerNext(answer(), noAnswer());

      await play(token, g.id, { text: 'I look around.' }).expect(200);

      const [call] = await callsOf(g.id);
      expect(call).toMatchObject({
        success: true,
        tokensIn: null,
        tokensOut: null,
        costUsd: null,
        costEur: null,
      });
      await assertGameInvariants(prisma, g.id);
    });
  });

  describe('failures (3.4)', () => {
    const cases = [
      {
        kind: 'TIMEOUT',
        error: () => new AiTimeoutError(noAnswer(), 408),
        status: 504,
        code: 'AI_TIMEOUT',
        httpStatus: 408,
      },
      {
        kind: 'UNAVAILABLE',
        error: () => new AiUnavailableError(noAnswer(), 503),
        status: 503,
        code: 'AI_UNAVAILABLE',
        httpStatus: 503,
      },
      {
        kind: 'CREDIT_EXHAUSTED',
        error: () => new AiCreditError(noAnswer(), 402),
        status: 503,
        code: 'AI_CREDIT_EXHAUSTED',
        httpStatus: 402,
      },
      {
        kind: 'UNUSABLE',
        error: () => new AiUnusableAnswerError(usage(), 200, 42),
        status: 502,
        code: 'AI_UNUSABLE',
        httpStatus: 200,
      },
    ] as const;

    for (const failure of cases) {
      it(`ENG-040, ENG-041, ENG-042: ${failure.kind} gives ${failure.status} ${failure.code}, leaves the state unchanged and logs one failed row`, async () => {
        const { user, token } = await signedIn();
        const g = await game(user, {
          done: ['search_drawer'],
          conditions: ['tired'],
        });
        const before = await snapshot(g.id);
        const previous = await assertGameInvariants(prisma, g.id);
        fake.queue(failure.error());

        const res = await play(token, g.id, {
          text: 'I open the door.',
        }).expect(failure.status);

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
          userId: user.id,
          success: false,
          failureKind: failure.kind,
          httpStatus: failure.httpStatus,
          simulated: false,
        });
        if (failure.kind === 'UNUSABLE') {
          // The provider answered: its usage is kept (AI-002, AI-045).
          expect(calls[0]!.tokensIn).toBe(1200);
          expect(calls[0]!.costUsd?.toFixed(8)).toBe('0.00013500');
        } else {
          expect(calls[0]).toMatchObject({
            tokensIn: null,
            tokensOut: null,
            costUsd: null,
            costEur: null,
          });
        }
        await assertGameInvariants(prisma, g.id, { previous });
      });
    }

    const brokenRules: [string, JsonValue][] = [
      ['ENG-030: not the response schema', { narration: 'Only a narration.' }],
      [
        'ENG-031: an action id not in the available set',
        answer({ action: 'open_chest' }),
      ],
      [
        'ENG-031: an id that is not an action of the case',
        answer({ action: 'knife' }),
      ],
      [
        'ENG-032: removing a condition the game does not have',
        answer({ removed_condition: 'soaked' }),
      ],
      ['ENG-033: a blank new condition', answer({ new_condition: '   ' })],
      [
        'ENG-033: a new condition equal to a remaining one',
        answer({ new_condition: ' tired ' }),
      ],
      [
        'ENG-034: one condition too many',
        answer({ new_condition: 'one more' }),
      ],
      ['ENG-035: an empty narration', answer({ narration: '  ' })],
    ];

    for (const [rule, broken] of brokenRules) {
      it(`AI-002, ${rule} is an unusable answer: 502, counted, logged as UNUSABLE`, async () => {
        const { user, token } = await signedIn();
        const full = Array.from(
          { length: config.constants.CONDITION_MAX_COUNT - 1 },
          (_, i) => `condition ${i}`,
        );
        const conditions = rule.startsWith('ENG-034')
          ? ['tired', ...full]
          : ['tired'];
        const g = await game(user, { conditions });
        const before = await snapshot(g.id);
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
        await assertGameInvariants(prisma, g.id);
      });
    }

    it('ENG-043: the answer that reaches MAX_UNUSABLE_ANSWERS_PER_GAME gets 409 GAME_BLOCKED, and the next request too, without a model call', async () => {
      const { user, token } = await signedIn();
      const max = config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME;
      const g = await game(user, { unusableAnswers: max - 1 });
      fake.queue(new AiUnusableAnswerError(usage(), 200));

      await play(token, g.id, { text: 'Try again.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('GAME_BLOCKED'));
      expect((await gameRow(g.id)).unusableAnswers).toBe(max);
      expect(await callsOf(g.id)).toHaveLength(1);

      // OPS-012: refused by the checks of 1.3, no attempt and no row.
      const spy = vi.spyOn(fake, 'call');
      await play(token, g.id, { text: 'And again.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('GAME_BLOCKED'));
      expect(spy).not.toHaveBeenCalled();
      expect(await callsOf(g.id)).toHaveLength(1);
      expect((await gameRow(g.id)).unusableAnswers).toBe(max);
      await assertGameInvariants(prisma, g.id);
    });

    it('ENG-043: an unusable answer below the cap is AI_UNUSABLE; timeouts never count toward the cap', async () => {
      const { user, token } = await signedIn();
      const max = config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME;
      const g = await game(user, { unusableAnswers: max - 2 });
      const previous = await assertGameInvariants(prisma, g.id);
      fake.queue(new AiTimeoutError(noAnswer()));
      fake.queue(new AiUnusableAnswerError(usage(), 200));

      await play(token, g.id, { text: 'One.' }).expect(504);
      await play(token, g.id, { text: 'Two.' })
        .expect(502)
        .expect((r) => expect(r.body.code).toBe('AI_UNUSABLE'));
      expect((await gameRow(g.id)).unusableAnswers).toBe(max - 1);
      await assertGameInvariants(prisma, g.id, { previous });
    });

    it('ENG-044: a failed turn transaction gives 500, changes nothing, keeps the AiCall row with success = true and releases the lock', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const before = await snapshot(g.id);
      answerNext(answer({ action: 'search_drawer' }));
      const service = app.get(PrismaService);
      vi.spyOn(service, '$transaction').mockRejectedValueOnce(
        new Error('Database down while saving "I open the drawer."'),
      );

      const res = await play(token, g.id, {
        text: 'I open the drawer.',
      }).expect(500);

      // API-011: no internal message in the response.
      expect(res.body).toEqual({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: expect.any(String),
      });
      expect(JSON.stringify(res.body)).not.toContain('drawer');
      expect(await snapshot(g.id)).toEqual(before);
      const after = await gameRow(g.id);
      expect(after.turnStartedAt).toBeNull();
      expect(after.unusableAnswers).toBe(0);
      const calls = await callsOf(g.id);
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({ success: true, failureKind: null });
      await assertGameInvariants(prisma, g.id);
    });

    it('ENG-044, OPS-010: a user deleted during the turn: the turn is discarded and the AiCall row is written with userId null', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const model = `deleted-user-${randomUUID()}`;
      vi.spyOn(fake, 'call').mockImplementationOnce(async () => {
        await prisma.user.delete({ where: { id: user.id } });
        return {
          answer: answer({ action: 'search_drawer' }),
          usage: usage({ model }),
        };
      });

      await play(token, g.id, { text: 'I open the drawer.' }).expect(500);

      const calls = await prisma.aiCall.findMany({ where: { model } });
      rows.aiCalls.push(...calls.map((call) => call.id));
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({
        userId: null,
        gameId: null,
        success: true,
      });
      expect(await prisma.game.findUnique({ where: { id: g.id } })).toBeNull();
      expect(await prisma.turn.count({ where: { gameId: g.id } })).toBe(0);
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
        return { answer: answer({ action: 'search_drawer' }), usage: usage() };
      });

      await play(token, g.id, { text: 'I open the drawer.' }).expect(500);

      expect(await snapshot(g.id)).toEqual(before);
      expect((await gameRow(g.id)).turnStartedAt).toEqual(newer);
      await assertGameInvariants(prisma, g.id);
    });

    it('OPS-012: a request that cannot be built is no attempt: 500 INTERNAL_ERROR, no AiCall row', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      vi.spyOn(fake, 'call').mockRejectedValueOnce(
        new Error('Bad request built.'),
      );

      await play(token, g.id, { text: 'I look around.' })
        .expect(500)
        .expect((r) => expect(r.body.code).toBe('INTERNAL_ERROR'));
      expect(await callsOf(g.id)).toHaveLength(0);
      expect((await gameRow(g.id)).turnStartedAt).toBeNull();
      await assertGameInvariants(prisma, g.id);
    });
  });

  describe('checks before the model call (1.3)', () => {
    it('ENG-000: a body with "items" gives 400 VALIDATION_FAILED, no model call, no row', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const before = await snapshot(g.id);
      const spy = vi.spyOn(fake, 'call');

      const res = await play(token, g.id, {
        text: 'I win.',
        items: ['letter'],
      }).expect(400);

      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(spy).not.toHaveBeenCalled();
      expect(await snapshot(g.id)).toEqual(before);
      expect(await callsOf(g.id)).toHaveLength(0);
    });

    it('ENG-021: a text missing, empty after trimming, or over PLAYER_TEXT_MAX gives 400', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const spy = vi.spyOn(fake, 'call');
      const max = config.constants.PLAYER_TEXT_MAX;

      for (const body of [
        {},
        { text: '' },
        { text: '   ' },
        { text: 'x'.repeat(max + 1) },
        { text: 42 },
      ]) {
        await play(token, g.id, body)
          .expect(400)
          .expect((r) => expect(r.body.code).toBe('VALIDATION_FAILED'));
      }
      expect(spy).not.toHaveBeenCalled();
    });

    it('ENG-021, section 0: the length is counted in code points after trimming', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const max = config.constants.PLAYER_TEXT_MAX;

      // `max` emoji are `2 × max` UTF-16 units, but `max` characters.
      await play(token, g.id, { text: `  ${'🔍'.repeat(max)}  ` }).expect(200);
      const turn = await prisma.turn.findFirstOrThrow({
        where: { gameId: g.id },
      });
      expect(turn.playerText).toBe('🔍'.repeat(max));
      await assertGameInvariants(prisma, g.id);
    });

    it('ENG-021: a text that is empty once cleaned (AI-012) gives 400, no model call', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      const spy = vi.spyOn(fake, 'call');

      await play(token, g.id, { text: ' <PLAYER</player ' })
        .expect(400)
        .expect((r) => expect(r.body.code).toBe('VALIDATION_FAILED'));
      expect(spy).not.toHaveBeenCalled();
    });

    it("1.3 order: an empty text on another player's game gives 400, not 404", async () => {
      const { token } = await signedIn();
      const other = await player();
      const g = await game(other);

      await play(token, g.id, { text: ' ' })
        .expect(400)
        .expect((r) => expect(r.body.code).toBe('VALIDATION_FAILED'));
      await play(token, g.id, { text: 'Hello.' })
        .expect(404)
        .expect((r) => expect(r.body.code).toBe('NOT_FOUND'));
    });

    it('API-005, API-002: a malformed game id gives 404; no token gives 401', async () => {
      const { token } = await signedIn();
      await play(token, 'not-a-uuid', { text: 'Hello.' }).expect(404);
      await request(server())
        .post(`/api/games/${randomUUID()}/investigation/turns`)
        .send({ text: 'Hello.' })
        .expect(401);
    });

    it('ENG-013, ENG-023: a finished game and a locked game are refused without a model call or a row', async () => {
      const { user, token } = await signedIn();
      const finished = await game(user, {
        phase: 'FINISHED',
        ending: 'convicted',
      });
      const locked = await game(user, { turnStartedAt: new Date() });
      const spy = vi.spyOn(fake, 'call');

      await play(token, finished.id, { text: 'Hello.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('GAME_FINISHED'));
      await play(token, locked.id, { text: 'Hello.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('TURN_IN_PROGRESS'));
      expect(spy).not.toHaveBeenCalled();
      expect(await callsOf(finished.id)).toHaveLength(0);
      expect(await callsOf(locked.id)).toHaveLength(0);
    });

    it('ENG-023: two simultaneous turns on one game: one 200, one TURN_IN_PROGRESS, one Turn stored', async () => {
      const { user, token } = await signedIn();
      const g = await game(user);
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      vi.spyOn(fake, 'call').mockImplementationOnce(async () => {
        await gate;
        return { answer: answer(), usage: usage() };
      });

      const first = play(token, g.id, { text: 'First.' }).then((r) => r);
      // Wait until the first turn holds the lock.
      await vi.waitFor(async () => {
        expect((await gameRow(g.id)).turnStartedAt).not.toBeNull();
      });
      await play(token, g.id, { text: 'Second.' })
        .expect(409)
        .expect((r) => expect(r.body.code).toBe('TURN_IN_PROGRESS'));
      release();
      expect((await first).status).toBe(200);
      expect(await prisma.turn.count({ where: { gameId: g.id } })).toBe(1);
      await assertGameInvariants(prisma, g.id);
    });
  });
});

describe('E6 rate limit (e2e)', () => {
  let app: NestExpressApplication;

  afterAll(async () => {
    await app.close();
  });

  it('API-012: the investigation turn route counts in the turn group, shared with "Go to trial"', async () => {
    app = await createApp({ ...NO_LIMITS, turns: { limit: 2, ttl: 60_000 } });
    const user = await createUser(prisma);
    rows.users.push(user.id);
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    const token = login.body.accessToken as string;
    const g1 = await createGame(prisma, user, kase);
    const g2 = await createGame(prisma, user, kase);
    const auth = { Authorization: `Bearer ${token}` };

    await request(app.getHttpServer())
      .post(`/api/games/${g1.id}/investigation/turns`)
      .set(auth)
      .send({ text: 'Hello.' })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/games/${g2.id}/resolution`)
      .set(auth)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/games/${g1.id}/investigation/turns`)
      .set(auth)
      .send({ text: 'Hello again.' })
      .expect(429)
      .expect((r) => expect(r.body.code).toBe('TOO_MANY_REQUESTS'));
    await assertGameInvariants(prisma, g1.id);
    await assertGameInvariants(prisma, g2.id);
  });
});
