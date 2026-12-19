// Test factory of AiCall, the call log (chapter 6, DATA-008, DATA-022).
import type { Constants } from '../../src/config/config.js';
import { type AiCall, Prisma } from '../../src/generated/prisma/client.js';
import type { AiFailureKind, Phase } from '../../src/generated/prisma/enums.js';
import { type Db, refuseUnlessUnsafe, testConfig } from './db.js';

export type AiCallConstants = Pick<Constants, 'USD_TO_EUR_RATE'>;

export interface AiCallOverrides {
  /** Default: the game's player, or none. Null: a deleted account (DATA-006). */
  user?: { id: string } | null;
  game?: { id: string } | null;
  /** Default: the game's phase, RESOLUTION for a finished game, else INVESTIGATION. */
  phase?: Phase;
  model?: string;
  /** Default: true, unless a failure kind is given or the call is simulated. */
  success?: boolean;
  /** Default: null on success, UNAVAILABLE on failure (DATA-022). */
  failureKind?: AiFailureKind | null;
  /** AI-063: a simulated failure, only in an administrator's own game. */
  simulated?: boolean;
  /** Default: 120 / 80 tokens and 0.00012 USD on success, null otherwise (DATA-022). */
  tokensIn?: number | null;
  tokensOut?: number | null;
  /** US dollars, as a decimal string (DATA-008). */
  costUsd?: string | null;
  /**
   * Euros. Always computed from costUsd and USD_TO_EUR_RATE (DATA-008, API-006);
   * set it only with `unsafe`.
   */
  costEur?: string | null;
  durationMs?: number;
  httpStatus?: number | null;
  createdAt?: Date;
  /** Default: from the config module (testConfig). */
  constants?: AiCallConstants;
  /** Allows a row the engine never writes, for tests of its own checks. */
  unsafe?: boolean;
}

/** DATA-008, API-006: costUsd × USD_TO_EUR_RATE, rounded half-up to 8 decimals. */
export function toEur(costUsd: string, rate: string): string {
  return new Prisma.Decimal(costUsd)
    .times(rate)
    .toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP)
    .toFixed(8);
}

export async function createAiCall(
  db: Db,
  overrides: AiCallOverrides = {},
): Promise<AiCall> {
  const constants = overrides.constants ?? testConfig().constants;
  const game = overrides.game
    ? await db.game.findUniqueOrThrow({ where: { id: overrides.game.id } })
    : null;
  const userId =
    overrides.user === undefined
      ? (game?.userId ?? null)
      : (overrides.user?.id ?? null);
  const user = userId
    ? await db.user.findUniqueOrThrow({ where: { id: userId } })
    : null;

  const simulated = overrides.simulated ?? false;
  const success =
    overrides.success ??
    (!simulated && (overrides.failureKind ?? null) === null);
  const failureKind =
    overrides.failureKind !== undefined
      ? overrides.failureKind
      : success
        ? null
        : 'UNAVAILABLE';
  // Usage only when the provider really answered (DATA-022).
  const answered = success && !simulated;
  const tokensIn =
    overrides.tokensIn !== undefined
      ? overrides.tokensIn
      : answered
        ? 120
        : null;
  const tokensOut =
    overrides.tokensOut !== undefined
      ? overrides.tokensOut
      : answered
        ? 80
        : null;
  const costUsd =
    overrides.costUsd !== undefined
      ? overrides.costUsd
      : answered
        ? '0.00012000'
        : null;
  const costEur =
    overrides.costEur !== undefined
      ? overrides.costEur
      : costUsd === null
        ? null
        : toEur(costUsd, constants.USD_TO_EUR_RATE);
  const phase =
    overrides.phase ??
    (game === null
      ? 'INVESTIGATION'
      : game.phase === 'FINISHED'
        ? 'RESOLUTION'
        : game.phase);

  const problems: string[] = [];
  if (phase === 'FINISHED') {
    problems.push('DATA-021: a call is never in the FINISHED phase');
  }
  if ((failureKind === null) !== success) {
    problems.push(
      'DATA-022: failureKind is null if and only if success is true',
    );
  }
  if ((costEur === null) !== (costUsd === null)) {
    problems.push('DATA-022: costEur is null if and only if costUsd is null');
  }
  if (overrides.costEur !== undefined) {
    problems.push('DATA-008: costEur is computed from costUsd, never given');
  }
  if (game !== null && userId !== null && game.userId !== userId) {
    problems.push("OPS-010: a call is logged for the game's own player");
  }
  if (simulated) {
    if (success) {
      problems.push('AI-063: a simulated call is a failure');
    }
    if ([tokensIn, tokensOut, costUsd].some((value) => value !== null)) {
      problems.push('DATA-022: a simulated call has no tokens and no cost');
    }
    if (user !== null && user.role !== 'ADMINISTRATOR') {
      problems.push(
        "AI-063: simulated failures only happen in an administrator's games",
      );
    }
  }
  refuseUnlessUnsafe(problems, overrides.unsafe);

  return db.aiCall.create({
    data: {
      userId,
      gameId: game?.id ?? null,
      phase,
      model: overrides.model ?? 'fake',
      tokensIn,
      tokensOut,
      costUsd,
      costEur,
      durationMs: overrides.durationMs ?? (simulated ? 0 : 1200),
      success,
      failureKind,
      httpStatus:
        overrides.httpStatus !== undefined
          ? overrides.httpStatus
          : answered
            ? 200
            : null,
      simulated,
      createdAt: overrides.createdAt,
    },
  });
}
