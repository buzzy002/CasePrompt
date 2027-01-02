// Test factory of Case, with its Action, Item and Ending rows and their relations,
// written from a case file (section 2.3). It is not the loader (loadCase): it runs
// none of the game-design checks of 2.4, only what keeps the rows consistent. For a
// valid file both write the same rows (test/case-load.e2e-spec.ts).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { codePointLength } from '../../src/common/text.js';
import type {
  Action,
  Case,
  Ending,
  Item,
} from '../../src/generated/prisma/client.js';
import { type CaseFile, TEST_IMAGES_DIR, testCaseFile } from './case-file.js';
import { type Db, FactoryError, inTransaction } from './db.js';

/** Section 2.3: the pattern of an image field, a file name only (CASE-003). */
const IMAGE = /^[a-z0-9-]+\.(png|jpg|webp)$/;
/** Section 2.3: the pattern of a case id, 1 to 50 characters. */
const CASE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CASE_ID_MAX = 50;

export interface CaseOptions {
  /**
   * Default: the file's id plus a short random suffix (`test-office-1a2b3c4d5e6f`),
   * so tests never share a case.
   */
  id?: string;
  /** Folder holding the images the file names (CASE-022). Default: the test images. */
  imagesDir?: string;
}

export type CreatedCase = Case & {
  actions: Action[];
  items: Item[];
  endings: Ending[];
};

/** The references and images that must exist before anything is written. */
function problemsOf(file: CaseFile, id: string, imagesDir: string): string[] {
  const problems: string[] = [];
  if (!CASE_ID.test(id) || codePointLength(id) > CASE_ID_MAX) {
    problems.push(`2.3: "${id}" is not a valid case id`);
  }
  // CASE-003: a file name only, checked before any disk access; then CASE-022:
  // every image named in the file exists.
  const itemImages = Object.values(file.items).flatMap(
    ({ image }) => image ?? [],
  );
  for (const image of [
    file.scene.image,
    file.resolution.image,
    ...itemImages,
  ]) {
    if (!IMAGE.test(image)) {
      problems.push(`CASE-003: image "${image}" is not a plain file name`);
    } else if (!existsSync(join(imagesDir, image))) {
      problems.push(`CASE-022: image "${image}" is not in ${imagesDir}`);
    }
  }
  // CASE-020, CASE-021: the relations only link rows of this case (DATA-024).
  const isAction = (code: string) => Object.hasOwn(file.actions, code);
  const isItem = (code: string) => Object.hasOwn(file.items, code);
  for (const [code, action] of Object.entries(file.actions)) {
    for (const required of action.requires ?? []) {
      if (!isAction(required) || required === code) {
        problems.push(
          `CASE-020: actions.${code}.requires: "${required}" is not another action of the case`,
        );
      }
    }
    for (const list of ['requires_items', 'helped_by', 'gives'] as const) {
      for (const item of action[list] ?? []) {
        if (!isItem(item)) {
          problems.push(
            `CASE-021: actions.${code}.${list}: unknown item "${item}"`,
          );
        }
      }
    }
  }
  for (const [code, ending] of Object.entries(file.endings)) {
    for (const item of ending.requires_items ?? []) {
      if (!isItem(item)) {
        problems.push(
          `CASE-021: endings.${code}.requires_items: unknown item "${item}"`,
        );
      }
    }
  }
  return problems;
}

/**
 * Writes a case and all its content in one transaction, as the loader does
 * (CASE-033). Every string is stored trimmed (2.3). Ids of the file become `code` (CASE-035, DATA-003).
 */
export async function createCase(
  db: Db,
  file: CaseFile = testCaseFile(),
  options: CaseOptions = {},
): Promise<CreatedCase> {
  const id =
    options.id ?? `${file.id}-${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const problems = problemsOf(file, id, options.imagesDir ?? TEST_IMAGES_DIR);
  if (problems.length > 0) {
    throw new FactoryError(problems);
  }

  return inTransaction(db, async (tx) => {
    await tx.case.create({
      data: {
        id,
        title: file.title.trim(),
        side: file.side,
        actionLimit: file.action_limit,
        intro: file.story.intro.trim(),
        truth: file.story.truth.trim(),
        aiGuidance: file.story.ai_guidance.trim(),
        sceneImage: file.scene.image.trim(),
        sceneDescription: file.scene.description.trim(),
        sceneDetails: (file.scene.details ?? []).map((detail) => detail.trim()),
        resolutionCharacter: file.resolution.character.trim(),
        resolutionImage: file.resolution.image.trim(),
        resolutionTone: file.resolution.tone.trim(),
      },
    });

    const itemIds = new Map<string, string>();
    for (const [code, item] of Object.entries(file.items)) {
      const row = await tx.item.create({
        data: {
          caseId: id,
          code,
          name: item.name.trim(),
          evidence: item.evidence ?? false,
          meaning: item.meaning?.trim() ?? null,
          description: item.description?.trim() ?? null,
          image: item.image ?? null,
        },
      });
      itemIds.set(code, row.id);
    }
    const items = (codes: string[] = []) => ({
      connect: codes.map((code) => ({ id: itemIds.get(code) })),
    });

    const actionIds = new Map<string, string>();
    for (const [code, action] of Object.entries(file.actions)) {
      const row = await tx.action.create({
        data: {
          caseId: id,
          code,
          description: action.description.trim(),
          aiHint: action.ai_hint?.trim() ?? null,
          result: action.result.trim(),
          requiresItems: items(action.requires_items),
          helpedBy: items(action.helped_by),
          gives: items(action.gives),
        },
      });
      actionIds.set(code, row.id);
    }
    // Second pass: an action may require one written after it.
    for (const [code, action] of Object.entries(file.actions)) {
      if ((action.requires ?? []).length > 0) {
        await tx.action.update({
          where: { id: actionIds.get(code) },
          data: {
            requires: {
              connect: (action.requires ?? []).map((required) => ({
                id: actionIds.get(required),
              })),
            },
          },
        });
      }
    }

    for (const [code, ending] of Object.entries(file.endings)) {
      await tx.ending.create({
        data: {
          caseId: id,
          code,
          outcome: ending.outcome,
          aiHint: ending.ai_hint.trim(),
          text: ending.text.trim(),
          requiresItems: items(ending.requires_items),
        },
      });
    }

    return tx.case.findUniqueOrThrow({
      where: { id },
      include: { actions: true, items: true, endings: true },
    });
  });
}
