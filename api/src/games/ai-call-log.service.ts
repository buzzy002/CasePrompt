import { Injectable, Logger } from '@nestjs/common';
import type { AiPhase, AiUsage } from '../ai/ai.provider.js';
import { errorName } from '../common/error-name.js';
import { AppConfig } from '../config/config.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AiFailureKind } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** One model call attempt, as the engine judged it (AI-002, OPS-010). */
export interface AiCallEntry {
  userId: string;
  gameId: string;
  phase: AiPhase;
  usage: AiUsage;
  /** Null iff the answer was used (DATA-022). */
  failureKind: AiFailureKind | null;
  httpStatus: number | null;
  /** AI-063: left out of the cost figures (OPS-021). */
  simulated: boolean;
}

/**
 * DATA-008, API-006: a cost in US dollars as a Decimal of 8 decimals, rounded half-up,
 * and its euro value, `costUsd × USD_TO_EUR_RATE` rounded half-up to 8 decimals.
 * Both are null when the provider reported no cost (AI-045, DATA-022).
 */
export function costsOf(
  costUsd: number | null,
  usdToEurRate: string,
): { costUsd: Prisma.Decimal | null; costEur: Prisma.Decimal | null } {
  if (costUsd === null) {
    return { costUsd: null, costEur: null };
  }
  const usd = new Prisma.Decimal(costUsd).toDecimalPlaces(
    8,
    Prisma.Decimal.ROUND_HALF_UP,
  );
  const eur = usd
    .times(usdToEurRate)
    .toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP);
  return { costUsd: usd, costEur: eur };
}

/** The call log of section 6.2: one `AiCall` row per model call attempt. */
@Injectable()
export class AiCallLogService {
  private readonly logger = new Logger('AiCallLog');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /**
   * OPS-010: writes the row of one attempt, outside any turn transaction, so a failed
   * turn still leaves it (ENG-041). If the user (or the game, deleted with its user,
   * DATA-006) no longer exists, the row is written without them. Never throws: a
   * failure to write goes to the server log and the player's response is unchanged.
   */
  async record(entry: AiCallEntry): Promise<void> {
    try {
      await this.write(entry, entry.userId, entry.gameId);
    } catch (error) {
      if (!isForeignKeyError(error)) {
        this.logFailure(entry, error);
        return;
      }
      // OPS-010: the user was deleted during the turn, and the game with them.
      try {
        const [user, game] = await Promise.all([
          this.prisma.user.findUnique({
            where: { id: entry.userId },
            select: { id: true },
          }),
          this.prisma.game.findUnique({
            where: { id: entry.gameId },
            select: { id: true },
          }),
        ]);
        await this.write(entry, user?.id ?? null, game?.id ?? null);
      } catch (retryError) {
        this.logFailure(entry, retryError);
      }
    }
  }

  private async write(
    entry: AiCallEntry,
    userId: string | null,
    gameId: string | null,
  ): Promise<void> {
    const { usage, failureKind } = entry;
    const { costUsd, costEur } = costsOf(
      usage.costUsd,
      this.config.constants.USD_TO_EUR_RATE,
    );
    await this.prisma.aiCall.create({
      data: {
        userId,
        gameId,
        phase: entry.phase, // DATA-021: never FINISHED
        model: usage.model, // OPS-011: the model that answered
        tokensIn: usage.tokensIn,
        tokensOut: usage.tokensOut,
        costUsd,
        costEur,
        durationMs: usage.durationMs,
        success: failureKind === null,
        failureKind,
        httpStatus: entry.httpStatus,
        simulated: entry.simulated,
      },
    });
  }

  private logFailure(entry: AiCallEntry, error: unknown): void {
    this.logger.error(
      `Call log row not written: game ${entry.gameId}, ${errorName(error)}`,
    );
  }
}

/** Prisma's P2003: a foreign key points to a row that no longer exists. */
function isForeignKeyError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2003'
  );
}
