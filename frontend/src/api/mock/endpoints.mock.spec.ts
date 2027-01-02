import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../client.js';
import type { Api } from '../endpoints.js';
import type { ErrorCode } from '../types.js';
import {
  DEMO_ADMIN_EMAIL,
  DEMO_PLAYER_EMAIL,
  MOCK_CASE,
  MOCK_DISCOUNT_CODE,
  MOCK_RESOLUTION_TURN_LIMIT,
} from './data.js';
import { createMockApi } from './endpoints.mock.js';

function newApi(): Api {
  return createMockApi({ latencyMs: 0 });
}

// Awaits a call that must fail and returns its ApiError.
async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('The call was expected to fail');
}

async function adminApi(): Promise<Api> {
  const api = newApi();
  await api.login(DEMO_ADMIN_EMAIL, 'any password');
  return api;
}

async function expectCode(
  promise: Promise<unknown>,
  code: ErrorCode,
): Promise<void> {
  expect((await errorOf(promise)).code).toBe(code);
}

async function startGame(api: Api): Promise<string> {
  return (await api.startGame(MOCK_CASE.id)).id;
}

async function playInvestigation(api: Api, gameId: string): Promise<void> {
  for (let turn = 0; turn < MOCK_CASE.actionLimit; turn += 1) {
    await api.investigationTurn(gameId, 'I look around');
  }
}

afterEach(() => {
  vi.useRealTimers();
});

describe('mock: a game', () => {
  it('ENG-011, ENG-012: goes from INVESTIGATION to RESOLUTION to FINISHED', async () => {
    const api = newApi();
    const started = await api.startGame(MOCK_CASE.id);
    expect(started.phase).toBe('INVESTIGATION');
    expect(started.actionsLeft).toBe(MOCK_CASE.actionLimit);
    expect(started.resolutionTurnsLeft).toBe(MOCK_RESOLUTION_TURN_LIMIT);

    for (let left = MOCK_CASE.actionLimit - 1; left >= 1; left -= 1) {
      const result = await api.investigationTurn(started.id, 'I look around');
      expect(result.game).toEqual({
        phase: 'INVESTIGATION',
        actionsLeft: left,
        resolutionTurnsLeft: MOCK_RESOLUTION_TURN_LIMIT,
      });
      expect(result.turn.narration).toBe(
        'You look around in silence. Nothing seems to have moved.',
      );
      expect(result.turn.aiGenerated).toBe(true);
      expect(result.itemsGained).toEqual([]);
      expect(result.ending).toBeNull();
    }
    const lastInvestigation = await api.investigationTurn(
      started.id,
      'I look around',
    );
    expect(lastInvestigation.game.phase).toBe('RESOLUTION');
    expect(lastInvestigation.game.actionsLeft).toBe(0);

    for (let left = MOCK_RESOLUTION_TURN_LIMIT - 1; left >= 1; left -= 1) {
      const result = await api.resolutionTurn(
        started.id,
        'Your honour, my client is innocent',
      );
      expect(result.game).toEqual({
        phase: 'RESOLUTION',
        actionsLeft: 0,
        resolutionTurnsLeft: left,
      });
      expect(result.turn.narration).toBe('The judge listens without a word.');
      expect(result.itemsGained).toEqual([]);
      expect(result.ending).toBeNull();
    }
    const final = await api.resolutionTurn(started.id, 'I rest my case');
    expect(final.game.phase).toBe('FINISHED');
    // No key found: the only reachable ending is the one without requirement.
    expect(final.ending).toMatchObject({ code: 'convicted', outcome: 'LOSS' });

    const finished = await api.getGame(started.id);
    expect(finished.phase).toBe('FINISHED');
    expect(finished.finishedAt).not.toBeNull();
    expect(finished.ending?.code).toBe('convicted');
    // ENG-055: numbers run across both phases.
    const total = MOCK_CASE.actionLimit + MOCK_RESOLUTION_TURN_LIMIT;
    expect(finished.history.map((turn) => turn.number)).toEqual(
      Array.from({ length: total }, (_, index) => index + 1),
    );
    expect((await api.listGames())[0]?.outcome).toBe('LOSS');
  });

  it('ENG-050: "search the drawer" gives the brass key once, and the key wins the trial', async () => {
    const api = newApi();
    const gameId = await startGame(api);

    const first = await api.investigationTurn(
      gameId,
      'Search the drawer, please',
    );
    expect(first.itemsGained).toEqual([
      {
        code: 'key',
        name: 'Brass key',
        evidence: false,
        description: 'A small brass key, worn smooth. No label, no number.',
        image: null,
      },
    ]);
    expect(first.turn.result).toBe('In the drawer: a small brass key.');

    const second = await api.investigationTurn(
      gameId,
      'search the drawer again',
    );
    expect(second.itemsGained).toEqual([]);
    expect(second.turn.result).toBeNull();
    // Every turn costs an action, triggered or not (ENG-052).
    expect(second.game.actionsLeft).toBe(MOCK_CASE.actionLimit - 2);
    expect((await api.getGame(gameId)).evidenceFile).toHaveLength(1);

    await api.goToTrial(gameId);
    let last = await api.resolutionTurn(gameId, 'The key proves it');
    for (let turn = 1; turn < MOCK_RESOLUTION_TURN_LIMIT; turn += 1) {
      last = await api.resolutionTurn(gameId, 'The key proves it');
    }
    expect(last.ending).toMatchObject({ code: 'acquitted', outcome: 'WIN' });
  });

  it('ENG-040: "fail" throws AI_UNAVAILABLE and does not change the game', async () => {
    const api = newApi();
    const gameId = await startGame(api);
    await api.investigationTurn(gameId, 'I look around');
    const before = await api.getGame(gameId);

    const error = await errorOf(api.investigationTurn(gameId, 'fail'));
    expect(error.code).toBe('AI_UNAVAILABLE');
    expect(error.status).toBe(503);
    expect(await api.getGame(gameId)).toEqual(before);

    await api.goToTrial(gameId);
    const trialBefore = await api.getGame(gameId);
    await expectCode(api.resolutionTurn(gameId, 'fail'), 'AI_UNAVAILABLE');
    expect(await api.getGame(gameId)).toEqual(trialBefore);
  });

  it('ENG-015: goToTrial switches the phase without storing a turn or using an action', async () => {
    const api = newApi();
    const gameId = await startGame(api);
    await api.investigationTurn(gameId, 'I look around');

    const trial = await api.goToTrial(gameId);
    expect(trial.phase).toBe('RESOLUTION');
    expect(trial.actionsLeft).toBe(MOCK_CASE.actionLimit - 1);
    expect(trial.history).toHaveLength(1);
  });

  it('ENG-013, ENG-014: refuses a turn of the wrong kind or on a finished game', async () => {
    const api = newApi();
    const gameId = await startGame(api);

    await expectCode(api.resolutionTurn(gameId, 'Too early'), 'WRONG_PHASE');
    await api.goToTrial(gameId);
    await expectCode(api.investigationTurn(gameId, 'Too late'), 'WRONG_PHASE');
    await expectCode(api.goToTrial(gameId), 'WRONG_PHASE');

    for (let turn = 0; turn < MOCK_RESOLUTION_TURN_LIMIT; turn += 1) {
      await api.resolutionTurn(gameId, 'I rest my case');
    }
    await expectCode(api.investigationTurn(gameId, 'Again'), 'GAME_FINISHED');
    await expectCode(api.resolutionTurn(gameId, 'Again'), 'GAME_FINISHED');
    await expectCode(api.goToTrial(gameId), 'GAME_FINISHED');
  });

  it('ENG-021: checks the text length in code points', async () => {
    const api = newApi();
    const game = await api.startGame(MOCK_CASE.id);

    await expectCode(
      api.investigationTurn(game.id, '   '),
      'VALIDATION_FAILED',
    );
    await expectCode(
      api.investigationTurn(game.id, 'a'.repeat(game.playerTextMax + 1)),
      'VALIDATION_FAILED',
    );
    // 500 emojis are 1000 UTF-16 units but only 500 characters: accepted.
    const accepted = await api.investigationTurn(
      game.id,
      '😀'.repeat(game.playerTextMax),
    );
    expect(accepted.turn.number).toBe(1);
  });

  it("ENG-020: lists the games newest first and hides other players' games", async () => {
    const api = newApi();
    const first = await startGame(api);
    const second = await startGame(api);
    expect((await api.listGames()).map((game) => game.id)).toEqual([
      second,
      first,
    ]);

    await api.login(DEMO_ADMIN_EMAIL, 'any password');
    expect(await api.listGames()).toEqual([]);
    await expectCode(api.getGame(first), 'NOT_FOUND');
    await expectCode(
      api.investigationTurn(first, 'I look around'),
      'NOT_FOUND',
    );
  });

  it('API-005: knows its case and refuses any other id', async () => {
    const api = newApi();
    expect(await api.listCases()).toEqual([MOCK_CASE]);
    expect(await api.getCase(MOCK_CASE.id)).toEqual(MOCK_CASE);
    await expectCode(api.getCase('unknown-case'), 'NOT_FOUND');
    await expectCode(api.startGame('unknown-case'), 'NOT_FOUND');
    await expectCode(api.getGame('unknown-game'), 'NOT_FOUND');
  });
});

// Well formed, as a real game id is a UUID (API-005), but unknown.
const UNKNOWN_GAME = '00000000-0000-4000-8000-000000000000';

describe('mock: checks and simulated failures', () => {
  it('ENG-021, ENG-020: checks the text before the owner of the game, as in 1.3', async () => {
    const api = newApi();
    await expectCode(
      api.investigationTurn(UNKNOWN_GAME, '   '),
      'VALIDATION_FAILED',
    );
    await expectCode(
      api.investigationTurn(UNKNOWN_GAME, 'I look around'),
      'NOT_FOUND',
    );
  });

  it.each([
    ['TIMEOUT', 504, 'AI_TIMEOUT'],
    ['UNAVAILABLE', 503, 'AI_UNAVAILABLE'],
    ['CREDIT_EXHAUSTED', 503, 'AI_CREDIT_EXHAUSTED'],
    ['UNUSABLE', 502, 'AI_UNUSABLE'],
  ] as const)(
    'AI-063, ENG-040: a simulated %s fails both turns and changes nothing',
    async (kind, status, code) => {
      const api = await adminApi();
      const game = await api.startGame(MOCK_CASE.id);
      await api.setSimulatedFailure(kind);

      const error = await errorOf(
        api.investigationTurn(game.id, 'I look around'),
      );
      expect([error.status, error.code]).toEqual([status, code]);
      expect(await api.getGame(game.id)).toEqual(game);

      await api.goToTrial(game.id);
      await expectCode(api.resolutionTurn(game.id, 'He did it.'), code);
      expect((await api.getGame(game.id)).history).toEqual([]);
    },
  );

  it('AI-063: switched off, the turns work again', async () => {
    const api = await adminApi();
    const game = await api.startGame(MOCK_CASE.id);
    await api.setSimulatedFailure('TIMEOUT');
    await api.setSimulatedFailure(null);

    expect(
      (await api.investigationTurn(game.id, 'I look around')).game.actionsLeft,
    ).toBe(game.actionsLeft - 1);
  });
});

describe('mock: accounts', () => {
  it('API-020: registers, then logs in', async () => {
    const api = newApi();
    const user = await api.register(
      '  New.Player@Test.local ',
      'long enough password',
    );
    expect(user).toMatchObject({
      email: 'new.player@test.local',
      role: 'PLAYER',
      plan: 'FREE',
      simulatedFailure: null,
    });

    const login = await api.login(
      'new.player@test.local',
      'long enough password',
    );
    expect(login.accessToken).not.toBe('');
    expect(login.expiresIn).toBeGreaterThan(0);
    expect((await api.me()).email).toBe('new.player@test.local');
  });

  it('API-020, API-010: refuses a taken email and invalid values with details', async () => {
    const api = newApi();
    await expectCode(
      api.register(DEMO_PLAYER_EMAIL, 'long enough password'),
      'EMAIL_TAKEN',
    );

    const error = await errorOf(api.register('not an email', 'short'));
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.details?.map((detail) => detail.path)).toEqual([
      'email',
      'password',
    ]);
  });

  it('API-020: gives the same error for an unknown email and a wrong password', async () => {
    const api = newApi();
    await expectCode(
      api.login('nobody@test.local', 'long enough password'),
      'INVALID_CREDENTIALS',
    );
    await expectCode(
      api.login(DEMO_PLAYER_EMAIL, 'wrong'),
      'INVALID_CREDENTIALS',
    );
  });

  it('API-021: deletes the account and its games, then nobody is signed in', async () => {
    const api = newApi();
    await startGame(api);

    await expectCode(api.deleteMe('wrong'), 'INVALID_CREDENTIALS');
    await api.deleteMe('my password');
    await expectCode(api.me(), 'UNAUTHENTICATED');
    await expectCode(api.listGames(), 'UNAUTHENTICATED');

    await api.login(DEMO_ADMIN_EMAIL, 'any password');
    expect(await api.listGames()).toEqual([]);
  });
});

describe('mock: plans and checkout', () => {
  it('API-025: serves the two plans', async () => {
    const plans = await newApi().plans();
    expect(plans).toEqual([
      {
        plan: 'FREE',
        name: 'Rookie',
        gamesPerMonth: 3,
        price: '0.00',
        currency: 'EUR',
      },
      {
        plan: 'PREMIUM',
        name: 'Detective',
        gamesPerMonth: 30,
        price: '4.99',
        currency: 'EUR',
      },
    ]);
  });

  it('OPS-006: accepts only the code SCHOOL, ignoring case and spaces', async () => {
    const api = newApi();
    await expectCode(
      api.checkoutDiscount('PREMIUM', 'NOPE'),
      'INVALID_DISCOUNT_CODE',
    );
    await expectCode(
      api.checkoutDiscount('PREMIUM', ''),
      'INVALID_DISCOUNT_CODE',
    );

    const quote = await api.checkoutDiscount(
      'PREMIUM',
      `  ${MOCK_DISCOUNT_CODE.toLowerCase()} `,
    );
    expect(quote).toEqual({
      plan: 'PREMIUM',
      price: '4.99',
      discountPercent: 100,
      total: '0.00',
      currency: 'EUR',
    });
    // The quote changes nothing (API-026).
    expect((await api.me()).plan).toBe('FREE');
  });

  it('API-026: moves the player to PREMIUM, then refuses a second checkout', async () => {
    const api = newApi();
    await expectCode(api.checkout('PREMIUM', 'NOPE'), 'INVALID_DISCOUNT_CODE');

    const user = await api.checkout('PREMIUM', MOCK_DISCOUNT_CODE);
    expect(user.plan).toBe('PREMIUM');
    expect((await api.me()).plan).toBe('PREMIUM');
    await expectCode(
      api.checkout('PREMIUM', MOCK_DISCOUNT_CODE),
      'ALREADY_ON_PLAN',
    );
    await expectCode(
      api.checkoutDiscount('PREMIUM', MOCK_DISCOUNT_CODE),
      'ALREADY_ON_PLAN',
    );
  });
});

describe('mock: administrator routes', () => {
  it('API-002: refuses every administrator route to a player', async () => {
    const api = newApi();
    await expectCode(api.listUsers(), 'FORBIDDEN');
    await expectCode(api.patchUser('mock-user-player', 'PREMIUM'), 'FORBIDDEN');
    await expectCode(api.setSimulatedFailure('TIMEOUT'), 'FORBIDDEN');
    await expectCode(api.costs(), 'FORBIDDEN');
    await expectCode(api.calls(), 'FORBIDDEN');
  });

  it('API-030: lists users and changes a plan', async () => {
    const api = await adminApi();
    const users = await api.listUsers();
    expect(users.map((user) => user.email)).toEqual([
      DEMO_PLAYER_EMAIL,
      DEMO_ADMIN_EMAIL,
    ]);
    expect(Object.keys(users[0] ?? {}).sort()).toEqual([
      'createdAt',
      'email',
      'id',
      'plan',
      'role',
    ]);

    const player = users.find((user) => user.email === DEMO_PLAYER_EMAIL);
    expect(player).toBeDefined();
    const updated = await api.patchUser(player?.id ?? '', 'PREMIUM');
    expect(updated.plan).toBe('PREMIUM');
    expect(
      (await api.listUsers()).find((user) => user.id === player?.id)?.plan,
    ).toBe('PREMIUM');
    await expectCode(api.patchUser('unknown-user', 'PREMIUM'), 'NOT_FOUND');
  });

  it("API-031: sets the caller's own simulated failure and reads it back from me()", async () => {
    const api = await adminApi();
    expect(await api.setSimulatedFailure('TIMEOUT')).toEqual({
      kind: 'TIMEOUT',
    });
    expect((await api.me()).simulatedFailure).toBe('TIMEOUT');
    expect(await api.setSimulatedFailure(null)).toEqual({ kind: null });
    expect((await api.me()).simulatedFailure).toBeNull();
  });

  it('OPS-022: gives consistent cost figures', async () => {
    const report = await (await adminApi()).costs('2026-12-01', '2026-12-03');
    const sum = (values: number[]): number =>
      values.reduce((total, value) => total + value, 0);
    expect(report.totals.calls).toBe(
      sum(report.perDay.map((day) => day.calls)),
    );
    expect(report.totals.calls).toBe(
      sum(report.perPlayer.map((player) => player.calls)),
    );
    expect(report.perPlayer.some((player) => player.userId === null)).toBe(
      true,
    );
  });

  it('OPS-013: pages the call log with a cursor', async () => {
    const api = await adminApi();
    const first = await api.calls({ limit: 2 });
    expect(first.rows).toHaveLength(2);
    expect(first.nextCursor).toBe(first.rows[1]?.id);

    const second = await api.calls({ limit: 2, cursor: first.nextCursor });
    expect(second.rows).toHaveLength(2);
    expect(second.nextCursor).toBe(second.rows[1]?.id);

    const third = await api.calls({ limit: 2, cursor: second.nextCursor });
    expect(third.rows).toHaveLength(1);
    expect(third.nextCursor).toBeNull();

    const ids = [...first.rows, ...second.rows, ...third.rows].map(
      (row) => row.id,
    );
    expect(new Set(ids).size).toBe(5);
    expect((await api.calls()).nextCursor).toBeNull();
    await expectCode(
      api.calls({ cursor: 'unknown-call' }),
      'VALIDATION_FAILED',
    );
    await expectCode(api.calls({ limit: 101 }), 'VALIDATION_FAILED');
  });
});

describe('mock: misc', () => {
  it('API-041: builds image URLs from the file name', () => {
    expect(newApi().imageUrl('mock-study.png')).toBe(
      '/api/images/mock-study.png',
    );
  });

  it('F3: waits 300 ms by default', async () => {
    vi.useFakeTimers();
    const api = createMockApi();
    let done = false;
    const call = api.plans().then(() => {
      done = true;
    });

    await vi.advanceTimersByTimeAsync(299);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await call;
    expect(done).toBe(true);
  });

  it('F3: never lets a screen change its state by mutating an answer', async () => {
    const api = newApi();
    const gameId = await startGame(api);
    const received = await api.getGame(gameId);
    received.actionsLeft = 0;
    received.history.push({
      number: 99,
      phase: 'INVESTIGATION',
      playerText: 'x',
      narration: 'x',
      aiGenerated: true,
      result: null,
    });
    await playInvestigation(api, gameId);
    expect((await api.getGame(gameId)).history).toHaveLength(
      MOCK_CASE.actionLimit,
    );
  });
});
