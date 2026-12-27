import { Injectable, Logger } from '@nestjs/common';
import {
  AiCreditError,
  AiError,
  AiTimeoutError,
  AiUnavailableError,
  AiUnusableAnswerError,
} from '../ai/ai.errors.js';
import { AiProvider, type AiRequest, type AiUsage } from '../ai/ai.provider.js';
import { FAKE_MODEL } from '../ai/fake.provider.js';
import { AppException } from '../common/errors.js';
import { AppConfig } from '../config/config.js';
import type { Validation } from '../engine/validate-answer.js';
import type { AiFailureKind } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiCallLogService } from './ai-call-log.service.js';
import type { TurnContext } from './turn-guard.service.js';

/** What a turn knows of its caller when it calls the model. */
export interface ModelCallTurn {
  userId: string;
  context: TurnContext;
}

/**
 * The model call of a turn, shared by both turn routes (E6, E8): one provider call,
 * the engine's own validation, the call log row, then either the accepted answer or
 * the failure of 3.4 (ENG-040 to ENG-043, AI-002, OPS-010).
 */
@Injectable()
export class ModelCallService {
  private readonly logger = new Logger('ModelCall');

  constructor(
    private readonly provider: AiProvider,
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly log: AiCallLogService,
  ) {}

  /**
   * Calls the model once (AI-004) and returns the answer `validate` accepted. In the
   * order of OPS-010: answer, validation, log row; the caller then runs the turn
   * transaction. On a failure the state is unchanged (ENG-040), except
   * `unusableAnswers` for an unusable answer (ENG-042), and an AppException with the
   * code of 3.4 is thrown.
   *
   * AI-063: while the player, an administrator, simulates a failure, the turn fails
   * with it at once and the provider is not called.
   *
   * An error that is not one of the four of AI-002 (a request that could not be
   * built) is not a call attempt: no row (OPS-012), and it is rethrown as it is, so it
   * becomes 500 INTERNAL_ERROR.
   */
  async call<T>(
    turn: ModelCallTurn,
    request: AiRequest,
    validate: (answer: unknown) => Validation<T>,
  ): Promise<T> {
    const startedAt = performance.now();
    const simulated = await this.simulatedFailureOf(turn.userId);
    if (simulated !== null) {
      throw await this.simulate(turn, request, simulated, startedAt);
    }

    let result;
    try {
      result = await this.provider.call(request);
    } catch (error) {
      if (!(error instanceof AiError)) {
        throw error;
      }
      await this.record(
        turn,
        request,
        error.usage,
        kindOf(error),
        error.httpStatus,
      );
      this.logFailure(
        turn,
        kindOf(error),
        error.httpStatus,
        error.answerLength,
      );
      if (error instanceof AiUnusableAnswerError) {
        throw await this.unusable(turn);
      }
      throw failureException(kindOf(error));
    }

    // AI-002: a valid JSON answer that breaks a rule of the turn is unusable too.
    const verdict = validate(result.answer);
    const kind = verdict.ok ? null : 'UNUSABLE';
    await this.record(turn, request, result.usage, kind, result.httpStatus);
    if (!verdict.ok) {
      this.logFailure(turn, 'UNUSABLE', result.httpStatus, result.answerLength);
      throw await this.unusable(turn);
    }
    return verdict.value;
  }

  /**
   * AI-063: the failure the player of this turn simulates, or null. The turn guard
   * already checked that the game is theirs (ENG-020), so it never affects another
   * player's game. The role is checked too: only an administrator may have one
   * (DATA-023).
   */
  private async simulatedFailureOf(
    userId: string,
  ): Promise<AiFailureKind | null> {
    const admin = await this.prisma.user.findFirst({
      where: { id: userId, role: 'ADMINISTRATOR' },
      select: { simulatedFailure: true },
    });
    return admin?.simulatedFailure ?? null;
  }

  /**
   * AI-063: logged like a real failure, with the `simulated` flag, the configured
   * model name, and no tokens or costs (DATA-022). An unusable answer is not counted
   * (ENG-042), so a demo never blocks the game (ENG-043).
   */
  private async simulate(
    turn: ModelCallTurn,
    request: AiRequest,
    kind: AiFailureKind,
    startedAt: number,
  ): Promise<AppException> {
    const usage: AiUsage = {
      model: this.configuredModel(),
      tokensIn: null,
      tokensOut: null,
      costUsd: null,
      durationMs: Math.round(performance.now() - startedAt),
    };
    await this.record(turn, request, usage, kind, undefined, true);
    this.logFailure(turn, kind, undefined, undefined);
    return failureException(kind);
  }

  /** AI-063: OPENROUTER_MODEL, or `fake` with the fake provider. */
  private configuredModel(): string {
    const { provider, openRouterModel } = this.config.ai;
    // loadConfig refuses openrouter without a model (AI-001).
    return provider === 'openrouter' && openRouterModel !== undefined
      ? openRouterModel
      : FAKE_MODEL;
  }

  private record(
    turn: ModelCallTurn,
    request: AiRequest,
    usage: AiUsage,
    failureKind: AiFailureKind | null,
    httpStatus: number | undefined,
    simulated = false,
  ): Promise<void> {
    return this.log.record({
      userId: turn.userId,
      gameId: turn.context.gameId,
      phase: request.phase,
      usage,
      failureKind,
      httpStatus: httpStatus ?? null,
      simulated,
    });
  }

  /**
   * ENG-042: a real unusable answer is counted and saved, though the turn changed
   * nothing else. ENG-043: the answer that reaches the cap gets GAME_BLOCKED instead
   * of AI_UNUSABLE. The count is read with the lock held (1.3, step 6), and only this
   * turn can change it while it holds the lock, so it is the count before this answer.
   */
  private async unusable(turn: ModelCallTurn): Promise<AppException> {
    const { gameId, claimedAt, state } = turn.context;
    await this.prisma.game.updateMany({
      where: { id: gameId, turnStartedAt: claimedAt },
      data: { unusableAnswers: { increment: 1 } },
    });
    if (
      state.unusableAnswers + 1 >=
      this.config.constants.MAX_UNUSABLE_ANSWERS_PER_GAME
    ) {
      return new AppException(
        'GAME_BLOCKED',
        'The game master cannot continue this game. Start a new one.',
      );
    }
    return failureException('UNUSABLE');
  }

  /** AI-051: the game id, the failure kind, the provider's status and the answer length only. */
  private logFailure(
    turn: ModelCallTurn,
    kind: AiFailureKind,
    httpStatus: number | undefined,
    answerLength: number | undefined,
  ): void {
    this.logger.warn(
      `Model call failed: game ${turn.context.gameId}, kind ${kind}, ` +
        `status ${httpStatus ?? 'none'}, answer length ${answerLength ?? 'none'}`,
    );
  }
}

/** The failure kind stored in the call log (DATA-022) for each error of AI-002. */
export function kindOf(error: AiError): AiFailureKind {
  if (error instanceof AiTimeoutError) return 'TIMEOUT';
  if (error instanceof AiCreditError) return 'CREDIT_EXHAUSTED';
  if (error instanceof AiUnusableAnswerError) return 'UNUSABLE';
  if (error instanceof AiUnavailableError) return 'UNAVAILABLE';
  // AI-002 has exactly four kinds; anything else is treated as the provider down.
  return 'UNAVAILABLE';
}

/** The table of 3.4. The cap of ENG-043 is checked by the caller. */
function failureException(kind: AiFailureKind): AppException {
  switch (kind) {
    case 'TIMEOUT':
      return new AppException('AI_TIMEOUT', 'The AI provider timed out.');
    case 'CREDIT_EXHAUSTED':
      return new AppException(
        'AI_CREDIT_EXHAUSTED',
        'The AI provider has no credit left.',
      );
    case 'UNUSABLE':
      return new AppException(
        'AI_UNUSABLE',
        'The model gave an unusable answer.',
      );
    case 'UNAVAILABLE':
      // AI-050: any other provider status is shown as unavailable too.
      return new AppException(
        'AI_UNAVAILABLE',
        'The AI provider is unavailable.',
      );
  }
}
