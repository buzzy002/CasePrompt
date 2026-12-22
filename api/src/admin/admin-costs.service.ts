import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { Plan } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CostsQuery } from './admin.schemas.js';
import { type CostRange, costRange } from './cost-range.js';

/** OPS-022: every amount is in euros, a string with 8 decimals (API-006). */
export interface CostTotals {
  calls: number;
  failedCalls: number;
  tokensIn: number;
  tokensOut: number;
  costEur: string;
}

export interface CostsPerDay extends CostTotals {
  date: string;
}

/** `userId`, `email` and `plan` are null for the deleted accounts, grouped. */
export interface CostsPerPlayer {
  userId: string | null;
  email: string | null;
  plan: Plan | null;
  gamesStarted: number;
  calls: number;
  costEur: string;
}

export interface CostsView {
  totals: CostTotals;
  perDay: CostsPerDay[];
  perPlayer: CostsPerPlayer[];
}

/** Sums before they are written as strings: money stays a Decimal (DATA-008). */
export interface Figures {
  calls: number;
  failedCalls: number;
  tokensIn: number;
  tokensOut: number;
  costEur: Prisma.Decimal;
}

const ZERO: Figures = {
  calls: 0,
  failedCalls: 0,
  tokensIn: 0,
  tokensOut: 0,
  costEur: new Prisma.Decimal(0),
};

function add(a: Figures, b: Figures): Figures {
  return {
    calls: a.calls + b.calls,
    failedCalls: a.failedCalls + b.failedCalls,
    tokensIn: a.tokensIn + b.tokensIn,
    tokensOut: a.tokensOut + b.tokensOut,
    costEur: a.costEur.plus(b.costEur),
  };
}

function toCostTotals(figures: Figures): CostTotals {
  return {
    calls: figures.calls,
    failedCalls: figures.failedCalls,
    tokensIn: figures.tokensIn,
    tokensOut: figures.tokensOut,
    costEur: figures.costEur.toFixed(8),
  };
}

/** OPS-022: one entry per day of the range, zeros included, and their totals. */
export function toDailyCosts(
  days: string[],
  byDay: ReadonlyMap<string, Figures>,
): Pick<CostsView, 'totals' | 'perDay'> {
  const figures = days.map((date) => ({ date, sum: byDay.get(date) ?? ZERO }));
  return {
    totals: toCostTotals(figures.reduce((sum, d) => add(sum, d.sum), ZERO)),
    perDay: figures.map(({ date, sum }) => ({ date, ...toCostTotals(sum) })),
  };
}

/** The cost figures of section 6.3 (OPS-020 to OPS-022). */
@Injectable()
export class AdminCostsService {
  constructor(private readonly prisma: PrismaService) {}

  async costs(query: CostsQuery): Promise<CostsView> {
    const range = costRange(query, new Date());
    // One snapshot, so the totals, the days and the players always agree.
    return this.prisma.$transaction(
      async (tx) => ({
        ...toDailyCosts(range.days, await this.byDay(tx, range)),
        perPlayer: await this.perPlayer(tx, range),
      }),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /**
   * The sums of each day that has calls. Simulated calls are left out, failed real
   * ones are kept (OPS-021). PostgreSQL sums `costEur` as an exact numeric, and a
   * null counts as 0 (OPS-022). `createdAt` has no time zone and holds UTC, so
   * comparing it with plain dates gives UTC days whatever the session's time zone.
   */
  private async byDay(
    tx: Prisma.TransactionClient,
    { from, to }: CostRange,
  ): Promise<Map<string, Figures>> {
    const rows = await tx.$queryRaw<
      {
        date: string;
        calls: bigint;
        failedCalls: bigint;
        tokensIn: bigint;
        tokensOut: bigint;
        costEur: string;
      }[]
    >`
      SELECT to_char("createdAt", 'YYYY-MM-DD') AS "date",
             count(*) AS "calls",
             count(*) FILTER (WHERE NOT "success") AS "failedCalls",
             coalesce(sum("tokensIn"), 0) AS "tokensIn",
             coalesce(sum("tokensOut"), 0) AS "tokensOut",
             coalesce(sum("costEur"), 0)::text AS "costEur"
      FROM "AiCall"
      WHERE NOT "simulated"
        AND "createdAt" >= ${from}::date
        AND "createdAt" < ${to}::date + 1
      GROUP BY 1`;
    return new Map(
      rows.map((row) => [
        row.date,
        {
          calls: Number(row.calls),
          failedCalls: Number(row.failedCalls),
          tokensIn: Number(row.tokensIn),
          tokensOut: Number(row.tokensOut),
          costEur: new Prisma.Decimal(row.costEur),
        },
      ]),
    );
  }

  /**
   * OPS-022: one entry per user with a real call in the range, most expensive first
   * (then by email, so the order is stable). Calls of deleted accounts have no
   * `userId` (DATA-006), so they form one group, sorted by cost like the others.
   */
  private async perPlayer(
    tx: Prisma.TransactionClient,
    { start, end }: CostRange,
  ): Promise<CostsPerPlayer[]> {
    const groups = await tx.aiCall.groupBy({
      by: ['userId'],
      where: { simulated: false, createdAt: { gte: start, lte: end } },
      _count: { _all: true },
      _sum: { costEur: true },
    });
    const ids = groups.flatMap(({ userId }) => userId ?? []);
    const users = await tx.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, email: true, plan: true },
    });
    const games = await tx.game.groupBy({
      by: ['userId'],
      where: { userId: { in: ids }, startedAt: { gte: start, lte: end } },
      _count: { _all: true },
    });
    const userOf = new Map(users.map((user) => [user.id, user]));
    const gamesOf = new Map(games.map((g) => [g.userId, g._count._all]));

    return groups
      .map(({ userId, _count, _sum }) => {
        const user = userId === null ? undefined : userOf.get(userId);
        return {
          user,
          gamesStarted: user === undefined ? 0 : (gamesOf.get(user.id) ?? 0),
          calls: _count._all,
          cost: _sum.costEur ?? new Prisma.Decimal(0),
        };
      })
      .sort(
        (a, b) =>
          b.cost.comparedTo(a.cost) ||
          (a.user?.email ?? '').localeCompare(b.user?.email ?? ''),
      )
      .map(({ user, gamesStarted, calls, cost }) => ({
        userId: user?.id ?? null,
        email: user?.email ?? null,
        plan: user?.plan ?? null,
        gamesStarted,
        calls,
        costEur: cost.toFixed(8),
      }));
  }
}
