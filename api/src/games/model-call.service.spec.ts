import {
  AiCreditError,
  AiTimeoutError,
  AiUnavailableError,
  AiUnusableAnswerError,
} from '../ai/ai.errors.js';
import type { AiProvider, AiUsage } from '../ai/ai.provider.js';
import { AppException } from '../common/errors.js';
import { type AppConfig, loadConfig } from '../config/config.js';
import type { AiFailureKind } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AiCallLogService } from './ai-call-log.service.js';
import { kindOf, ModelCallService } from './model-call.service.js';
import type { TurnContext } from './turn-guard.service.js';

const config = unitConfig();
const usage: AiUsage = {
  model: 'm',
  tokensIn: null,
  tokensOut: null,
  costUsd: null,
  durationMs: 5,
};

function setup(
  call: AiProvider['call'],
  unusableAnswers = 0,
  simulated: { kind: AiFailureKind | null; config?: AppConfig } = {
    kind: null,
  },
) {
  const record = vi.fn().mockResolvedValue(undefined);
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  const service = new ModelCallService(
    { call } as AiProvider,
    {
      game: { updateMany },
      user: {
        findFirst: vi
          .fn()
          .mockResolvedValue({ simulatedFailure: simulated.kind }),
      },
    } as unknown as PrismaService,
    simulated.config ?? config,
    { record } as unknown as AiCallLogService,
  );
  const context = {
    gameId: 'g',
    claimedAt: new Date(0),
    state: { unusableAnswers },
  } as unknown as TurnContext;
  const run = () =>
    service.call(
      { userId: 'u', context },
      {
        phase: 'INVESTIGATION',
        system: 's',
        user: 'u',
        allowedIds: [],
        nullAllowed: true,
        isFinalTurn: false,
      },
      (answer) =>
        answer === 'good'
          ? { ok: true, value: answer }
          : { ok: false, rule: 'ENG-031' },
    );
  return { run, record, updateMany };
}

async function codeOf(promise: Promise<unknown>) {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AppException);
  return (error as AppException).toBody();
}

describe('ModelCallService', () => {
  it('AI-002: maps each typed error to its failure kind (DATA-022)', () => {
    expect(kindOf(new AiTimeoutError(usage))).toBe('TIMEOUT');
    expect(kindOf(new AiUnavailableError(usage))).toBe('UNAVAILABLE');
    expect(kindOf(new AiCreditError(usage))).toBe('CREDIT_EXHAUSTED');
    expect(kindOf(new AiUnusableAnswerError(usage))).toBe('UNUSABLE');
  });

  it('3.4: each failure gives its HTTP status and code; only unusable answers are counted (ENG-042)', async () => {
    const table = [
      [new AiTimeoutError(usage, 408), 504, 'AI_TIMEOUT', false],
      [new AiUnavailableError(usage, 503), 503, 'AI_UNAVAILABLE', false],
      [new AiUnavailableError(usage, 401), 503, 'AI_UNAVAILABLE', false], // AI-050
      [new AiCreditError(usage, 402), 503, 'AI_CREDIT_EXHAUSTED', false],
      [new AiUnusableAnswerError(usage, 200), 502, 'AI_UNUSABLE', true],
    ] as const;
    for (const [error, status, code, counted] of table) {
      const { run, record, updateMany } = setup(() => Promise.reject(error));
      expect(await codeOf(run())).toMatchObject({ statusCode: status, code });
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          failureKind: kindOf(error),
          httpStatus: error.httpStatus,
          usage,
          simulated: false,
        }),
      );
      expect(updateMany).toHaveBeenCalledTimes(counted ? 1 : 0);
    }
  });

  it('AI-002, OPS-010: a valid answer that breaks a rule is logged as UNUSABLE, after validation', async () => {
    const { run, record, updateMany } = setup(() =>
      Promise.resolve({ answer: 'bad', usage, httpStatus: 200 }),
    );
    expect(await codeOf(run())).toMatchObject({
      statusCode: 502,
      code: 'AI_UNUSABLE',
    });
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ failureKind: 'UNUSABLE', httpStatus: 200 }),
    );
    // ENG-042: counted, and only while this turn holds its lock (DATA-009).
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'g', turnStartedAt: new Date(0) },
      data: { unusableAnswers: { increment: 1 } },
    });
  });

  it('ENG-043: the unusable answer that reaches the cap gives 409 GAME_BLOCKED', async () => {
    const max = config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME;
    const { run } = setup(
      () => Promise.reject(new AiUnusableAnswerError(usage)),
      max - 1,
    );
    expect(await codeOf(run())).toMatchObject({
      statusCode: 409,
      code: 'GAME_BLOCKED',
    });
  });

  it('OPS-010: an accepted answer writes one successful row and is returned', async () => {
    const { run, record, updateMany } = setup(() =>
      Promise.resolve({ answer: 'good', usage }),
    );
    await expect(run()).resolves.toBe('good');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        failureKind: null,
        httpStatus: null,
        phase: 'INVESTIGATION',
      }),
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('OPS-012: an error that is not a call attempt is rethrown, with no row', async () => {
    const bug = new Error('cannot build');
    const { run, record } = setup(() => Promise.reject(bug));
    await expect(run()).rejects.toBe(bug);
    expect(record).not.toHaveBeenCalled();
  });

  it('AI-063: a simulated failure is logged with the configured model name, and the provider is not called', async () => {
    const openRouter = unitConfig({
      AI_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: 'unused',
      OPENROUTER_MODEL: 'vendor/model',
    });
    for (const [aiConfig, model] of [
      [openRouter, 'vendor/model'],
      [config, 'fake'],
    ] as const) {
      const call = vi.fn();
      const { run, record, updateMany } = setup(call, 0, {
        kind: 'UNUSABLE',
        config: aiConfig,
      });
      expect(await codeOf(run())).toMatchObject({
        statusCode: 502,
        code: 'AI_UNUSABLE',
      });
      expect(call).not.toHaveBeenCalled();
      expect(updateMany).not.toHaveBeenCalled(); // ENG-042
      expect(record).toHaveBeenCalledExactlyOnceWith({
        userId: 'u',
        gameId: 'g',
        phase: 'INVESTIGATION',
        usage: {
          model,
          tokensIn: null,
          tokensOut: null,
          costUsd: null,
          durationMs: expect.any(Number),
        },
        failureKind: 'UNUSABLE',
        httpStatus: null,
        simulated: true,
      });
    }
  });

  it('AI-051: the server log holds the game id, kind, status and answer length only', async () => {
    const warn = vi
      .spyOn((await import('@nestjs/common')).Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { run } = setup(() =>
      Promise.reject(new AiUnusableAnswerError(usage, 200, 37)),
    );
    await run().catch(() => undefined);
    expect(warn).toHaveBeenCalledWith(
      'Model call failed: game g, kind UNUSABLE, status 200, answer length 37',
    );
    warn.mockRestore();
  });
});

/** The configuration with its defaults, without any environment: no database here. */
function unitConfig(env: Record<string, string> = {}) {
  return loadConfig({
    JWT_SECRET: 'x'.repeat(32),
    DATABASE_URL: 'postgresql://unused',
    AI_PROVIDER: 'fake',
    ...env,
  });
}
