import { Injectable } from '@nestjs/common';
import { validationException } from '../common/validation.pipe.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { AiFailureKind, Phase } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CallsQuery } from './admin.schemas.js';

/** One row of the call log (OPS-013): never a prompt nor an answer (AI-051). */
export interface CallView {
  id: string;
  createdAt: string;
  userEmail: string | null;
  gameId: string | null;
  phase: Phase;
  model: string;
  tokensIn: number | null;
  tokensOut: number | null;
  costUsd: string | null;
  costEur: string | null;
  durationMs: number;
  success: boolean;
  failureKind: AiFailureKind | null;
  httpStatus: number | null;
  simulated: boolean;
}

export interface CallsPage {
  rows: CallView[];
  nextCursor: string | null;
}

/** The only columns read; of the user, only the email. */
const CALL_FIELDS = {
  id: true,
  createdAt: true,
  user: { select: { email: true } },
  gameId: true,
  phase: true,
  model: true,
  tokensIn: true,
  tokensOut: true,
  costUsd: true,
  costEur: true,
  durationMs: true,
  success: true,
  failureKind: true,
  httpStatus: true,
  simulated: true,
} as const satisfies Prisma.AiCallSelect;

type CallRow = Prisma.AiCallGetPayload<{ select: typeof CALL_FIELDS }>;

/** API-004: the explicit mapping; costs with 8 decimals, dates in UTC (API-006). */
export function toCallView(row: CallRow): CallView {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    userEmail: row.user?.email ?? null,
    gameId: row.gameId,
    phase: row.phase,
    model: row.model,
    tokensIn: row.tokensIn,
    tokensOut: row.tokensOut,
    costUsd: row.costUsd?.toFixed(8) ?? null,
    costEur: row.costEur?.toFixed(8) ?? null,
    durationMs: row.durationMs,
    success: row.success,
    failureKind: row.failureKind,
    httpStatus: row.httpStatus,
    simulated: row.simulated,
  };
}

/** The call log as administrators read it (OPS-013). */
@Injectable()
export class AdminCallsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * OPS-013: one page, by `createdAt` then `id`, newest first, starting after the
   * row `cursor`. One row more than the page tells whether a next page exists.
   */
  async page({ limit, cursor }: CallsQuery): Promise<CallsPage> {
    const found = await this.prisma.aiCall.findMany({
      where: cursor === undefined ? {} : await this.after(cursor),
      select: CALL_FIELDS,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const rows = found.slice(0, limit).map(toCallView);
    return {
      rows,
      nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null,
    };
  }

  /** The rows that come after `cursor`; an unknown one gives 400 (OPS-013). */
  private async after(cursor: string): Promise<Prisma.AiCallWhereInput> {
    const last = await this.prisma.aiCall.findUnique({
      where: { id: cursor },
      select: { id: true, createdAt: true },
    });
    if (last === null) {
      throw validationException([
        { path: ['cursor'], message: 'Must be the id of a call.' },
      ]);
    }
    return {
      OR: [
        { createdAt: { lt: last.createdAt } },
        { createdAt: last.createdAt, id: { lt: last.id } },
      ],
    };
  }
}
