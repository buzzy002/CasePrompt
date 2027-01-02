import { Injectable } from '@nestjs/common';
import type { CaseData, GameState } from '../engine/types.js';
import type { Phase } from '../generated/prisma/enums.js';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';

/** A Prisma client, or the client of a running transaction. */
export type Db = PrismaClient | Prisma.TransactionClient;

/** A stored Turn, as the prompts need it (E3, AI-014). */
export interface StoredHistoryTurn {
  playerText: string;
  narration: string;
}

const code = { select: { code: true } } as const;
const codes = (rows: { code: string }[]) => rows.map((row) => row.code);

/**
 * ENG-003: the done actions in the order they were applied, by `doneAt`. Within
 * actions done at the same instant, each comes as soon as its `requires` and
 * `requires_items` are met, so the engine re-checks them in a valid order; any
 * that never could come last, then by id, for the engine to report.
 */
export function doneInOrder(
  done: readonly { code: string; doneAt: Date }[],
  caseData: CaseData,
): string[] {
  const groups = new Map<number, string[]>();
  for (const row of done) {
    const time = row.doneAt.getTime();
    groups.set(time, [...(groups.get(time) ?? []), row.code]);
  }
  const order: string[] = [];
  const doneSet = new Set<string>();
  const owned = new Set<string>();
  const apply = (id: string) => {
    order.push(id);
    doneSet.add(id);
    caseData.actions.get(id)?.gives.forEach((item) => owned.add(item));
  };
  for (const time of [...groups.keys()].sort((a, b) => a - b)) {
    let pending = groups.get(time)!.sort();
    let ready: string[];
    do {
      ready = pending.filter((id) => {
        const action = caseData.actions.get(id);
        return (
          action !== undefined &&
          action.requires.every((r) => doneSet.has(r)) &&
          action.requiresItems.every((i) => owned.has(i))
        );
      });
      ready.forEach(apply);
      pending = pending.filter((id) => !ready.includes(id));
    } while (ready.length > 0);
    pending.forEach(apply);
  }
  return order;
}

/**
 * Reads games and cases from the database as the engine's types (E2), for the
 * turn routes (E5, E6, E8). Every id it returns is a case-file id (`code`,
 * CASE-035), never a database UUID. The results hold secrets: never send them to
 * the player (ENG-061).
 */
@Injectable()
export class GameStateRepository {
  /** The case with every relation as case-file ids (section 2.3). */
  async loadCaseData(db: Db, caseId: string): Promise<CaseData> {
    const row = await db.case.findUniqueOrThrow({
      where: { id: caseId },
      include: {
        actions: {
          include: {
            requires: code,
            requiresItems: code,
            helpedBy: code,
            gives: code,
          },
          orderBy: { code: 'asc' },
        },
        items: { orderBy: { code: 'asc' } },
        endings: { include: { requiresItems: code }, orderBy: { code: 'asc' } },
      },
    });
    return {
      title: row.title,
      side: row.side,
      actionLimit: row.actionLimit,
      intro: row.intro,
      truth: row.truth,
      aiGuidance: row.aiGuidance,
      sceneDescription: row.sceneDescription,
      sceneDetails: row.sceneDetails,
      resolutionCharacter: row.resolutionCharacter,
      resolutionTone: row.resolutionTone,
      actions: new Map(
        row.actions.map((a) => [
          a.code,
          {
            code: a.code,
            description: a.description,
            aiHint: a.aiHint,
            requires: codes(a.requires),
            requiresItems: codes(a.requiresItems),
            helpedBy: codes(a.helpedBy),
            gives: codes(a.gives),
            result: a.result,
          },
        ]),
      ),
      items: new Map(
        row.items.map((i) => [
          i.code,
          {
            code: i.code,
            name: i.name,
            evidence: i.evidence,
            meaning: i.meaning,
            description: i.description,
            image: i.image,
          },
        ]),
      ),
      endings: new Map(
        row.endings.map((e) => [
          e.code,
          {
            code: e.code,
            outcome: e.outcome,
            requiresItems: codes(e.requiresItems),
            aiHint: e.aiHint,
            text: e.text,
          },
        ]),
      ),
    };
  }

  /**
   * The state of one game (section 1.1, DATA-004). `caseData` is the game's own
   * case, used to order the done actions (ENG-003).
   */
  async loadGameState(
    db: Db,
    gameId: string,
    caseData: CaseData,
  ): Promise<GameState> {
    const game = await db.game.findUniqueOrThrow({
      where: { id: gameId },
      include: {
        done: { include: { action: code } },
        items: { include: { item: code } },
        ending: code,
        // DATA-020: the conditions, oldest first.
        conditions: { orderBy: { position: 'asc' } },
      },
    });
    return {
      phase: game.phase,
      done: new Set(
        doneInOrder(
          game.done.map((d) => ({ code: d.action.code, doneAt: d.doneAt })),
          caseData,
        ),
      ),
      items: new Set(game.items.map((i) => i.item.code)),
      conditions: game.conditions.map((c) => c.text),
      actionsLeft: game.actionsLeft,
      resolutionTurnsLeft: game.resolutionTurnsLeft,
      endingId: game.ending?.code ?? null,
      unusableAnswers: game.unusableAnswers,
      startedAt: game.startedAt,
      finishedAt: game.finishedAt,
    };
  }

  /**
   * The last `limit` turns of one phase of a game, oldest first, for the
   * history of the prompts (AI-014, HISTORY_WINDOW).
   */
  async loadHistory(
    db: Db,
    gameId: string,
    phase: Exclude<Phase, 'FINISHED'>,
    limit: number,
  ): Promise<StoredHistoryTurn[]> {
    const turns = await db.turn.findMany({
      where: { gameId, phase },
      orderBy: { number: 'desc' },
      take: limit,
      select: { playerText: true, narration: true },
    });
    return turns.reverse();
  }
}
