import { Injectable, Logger } from '@nestjs/common';
import {
  AiCreditError,
  AiError,
  AiTimeoutError,
  AiUnavailableError,
  AiUnusableAnswerError,
} from '../ai/ai.errors.js';
import { AiProvider, type AiRequest, type AiUsage } from '../ai/ai.provider.js';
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
   * An error that is not one of the four of AI-002 (a request that could not be
   * built) is not a call attempt: no row (OPS-012), and it is rethrown as it is, so it
   * becomes 500 INTERNAL_ERROR.
   */
  async call<T>(
    turn: ModelCallTurn,
    request: AiRequest,
    validate: (answer: unknown) => Validation<T>,
  ): Promise<T> {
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
      throw failureException(error);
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

  private record(
    turn: ModelCallTurn,
    request: AiRequest,
    usage: AiUsage,
    failureKind: AiFailureKind | null,
    httpStatus: number | undefined,
  ): Promise<void> {
    return this.log.record({
      userId: turn.userId,
      gameId: turn.context.gameId,
      phase: request.phase,
      usage,
      failureKind,
      httpStatus: httpStatus ?? null,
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
    return new AppException(
      'AI_UNUSABLE',
      'The model gave an unusable answer.',
    );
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

/** The table of 3.4, for the failures that are not an unusable answer. */
function failureException(error: AiError): AppException {
  switch (kindOf(error)) {
    case 'TIMEOUT':
      return new AppException('AI_TIMEOUT', 'The AI provider timed out.');
    case 'CREDIT_EXHAUSTED':
      return new AppException(
        'AI_CREDIT_EXHAUSTED',
        'The AI provider has no credit left.',
      );
    default:
      // AI-050: any other provider status is shown as unavailable too.
      return new AppException(
        'AI_UNAVAILABLE',
        'The AI provider is unavailable.',
      );
  }
}
