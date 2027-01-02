// Reads a stored case as the engine's CaseData (section 2.3, chapter 1).
//
// Stub: the step that reads games from the database for the engine will own this
// mapping; until it exists, the invariant checks of the tests use this one.
import type { CaseData } from '../../src/engine/types.js';
import type { CaseFile } from './case-file.js';
import type { Db } from './db.js';

const code = { select: { code: true } } as const;
const codes = (rows: { code: string }[]) => rows.map((row) => row.code);

/** The case with every relation as file ids (`code`, CASE-035). */
export async function loadCaseData(db: Db, caseId: string): Promise<CaseData> {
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
      endings: {
        include: { requiresItems: code },
        orderBy: { code: 'asc' },
      },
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

/** A case file (section 2.3) as the engine's CaseData, for unit tests without a database. */
export function caseDataFromFile(file: CaseFile): CaseData {
  const list = (ids: string[] | undefined) => ids ?? [];
  return {
    title: file.title.trim(),
    side: file.side,
    actionLimit: file.action_limit,
    intro: file.story.intro.trim(),
    truth: file.story.truth.trim(),
    aiGuidance: file.story.ai_guidance.trim(),
    sceneDescription: file.scene.description.trim(),
    sceneDetails: (file.scene.details ?? []).map((detail) => detail.trim()),
    resolutionCharacter: file.resolution.character.trim(),
    resolutionTone: file.resolution.tone.trim(),
    actions: new Map(
      Object.entries(file.actions).map(([id, a]) => [
        id,
        {
          code: id,
          description: a.description.trim(),
          aiHint: a.ai_hint?.trim() ?? null,
          requires: list(a.requires),
          requiresItems: list(a.requires_items),
          helpedBy: list(a.helped_by),
          gives: list(a.gives),
          result: a.result.trim(),
        },
      ]),
    ),
    items: new Map(
      Object.entries(file.items).map(([id, i]) => [
        id,
        {
          code: id,
          name: i.name.trim(),
          evidence: i.evidence ?? false,
          meaning: i.meaning?.trim() ?? null,
          description: i.description?.trim() ?? null,
          image: i.image ?? null,
        },
      ]),
    ),
    endings: new Map(
      Object.entries(file.endings).map(([id, e]) => [
        id,
        {
          code: id,
          outcome: e.outcome,
          requiresItems: list(e.requires_items),
          aiHint: e.ai_hint.trim(),
          text: e.text.trim(),
        },
      ]),
    ),
  };
}
