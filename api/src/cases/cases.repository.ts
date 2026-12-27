import { Injectable } from '@nestjs/common';
import type { Db } from '../games/game-state.repository.js';
import { type CaseView, toCaseView } from '../games/mappers.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The columns of a CaseView (5.3), and nothing else (ENG-061, ENG-063). */
export const CASE_VIEW_SELECT = {
  id: true,
  title: true,
  side: true,
  actionLimit: true,
  intro: true,
  sceneImage: true,
  resolutionCharacter: true,
  resolutionImage: true,
} as const;

/** Reads the cases a player may see and start (CASE-037). */
@Injectable()
export class CasesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** CASE-037: active cases only, ordered by id so the list is stable. */
  async listActive(): Promise<CaseView[]> {
    const rows = await this.prisma.case.findMany({
      where: { active: true },
      select: CASE_VIEW_SELECT,
      orderBy: { id: 'asc' },
    });
    return rows.map(toCaseView);
  }

  /** CASE-037: an active case, or null when it is unknown or retired. */
  async findActive(
    caseId: string,
    db: Db = this.prisma,
  ): Promise<CaseView | null> {
    const row = await db.case.findFirst({
      where: { id: caseId, active: true },
      select: CASE_VIEW_SELECT,
    });
    return row === null ? null : toCaseView(row);
  }

  /**
   * findActive for a game about to be created in `tx`: the case can be neither retired
   * (CASE-037) nor changed by the loader (CASE-034) until that transaction ends.
   */
  async lockActive(
    caseId: string,
    tx: Prisma.TransactionClient,
  ): Promise<CaseView | null> {
    // Waits for an import in progress. SHARE: simultaneous starts do not wait for each
    // other. The case is read after it, so what the import wrote is seen.
    await tx.$queryRaw`SELECT "id" FROM "Case" WHERE "id" = ${caseId} FOR SHARE`;
    return this.findActive(caseId, tx);
  }
}
