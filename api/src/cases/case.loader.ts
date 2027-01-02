import { isDeepStrictEqual } from 'node:util';
import type { z } from 'zod';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { caseSchema } from './case.schema.js';
import { type CaseError, formatPath, validateCase } from './case.validate.js';

// CASE-033 to CASE-037: writes case files into the database. This is the only code that
// writes the Case, Action, Item and Ending tables (section 4.2).

/** A valid case file, with its texts trimmed and its defaults filled in (section 2.3). */
type ParsedCase = z.output<typeof caseSchema>;
type Tx = Prisma.TransactionClient;

/** How long an import may take. Prisma's default, 5 seconds, is short for many cases. */
const TRANSACTION_TIMEOUT_MS = 60_000;

/** The file is not valid (2.4), or its changes are not allowed (CASE-034). */
export class CaseLoadError extends Error {
  constructor(
    summary: string,
    /** CASE-031: every error at once, each with its path in the file. */
    readonly errors: CaseError[],
  ) {
    super(
      [summary, ...errors.map((e) => `  ${e.path}: ${e.message}`)].join('\n'),
    );
    this.name = 'CaseLoadError';
  }
}

/** CASE-034: the file is valid, but the case has games that its changes would break. */
export class CaseHasGamesError extends CaseLoadError {
  constructor(id: string, errors: CaseError[]) {
    super(
      `Case "${id}" has games, these changes are refused (CASE-034):`,
      errors,
    );
    this.name = 'CaseHasGamesError';
  }
}

export interface LoadCaseOptions {
  /** CASE-022: the folder of the images. The commands always pass cases/images/. */
  imagesDir: string;
  /** CASE-036: delete the games of the case first. The caller refuses it in production. */
  resetGames?: boolean;
}

export interface LoadCaseResult {
  id: string;
  /** `unchanged`: the database already held exactly this case, nothing was written. */
  status: 'created' | 'updated' | 'unchanged';
  /** The games deleted by `resetGames` (CASE-036). */
  deletedGames: number;
}

/**
 * Validates a parsed case file, then writes it in one transaction (CASE-033): a new case
 * is created, an existing one is updated and made active again (CASE-034, CASE-037).
 * Throws a CaseLoadError listing every problem, and then writes nothing.
 */
export async function loadCase(
  prisma: PrismaClient,
  json: unknown,
  { imagesDir, resetGames = false }: LoadCaseOptions,
): Promise<LoadCaseResult> {
  const file = parseCase(json, imagesDir);
  return prisma.$transaction((tx) => importCase(tx, file, resetGames), {
    timeout: TRANSACTION_TIMEOUT_MS,
  });
}

/** Some cases of a loadCases have games that their files would break (CASE-034). */
export class CasesRefusedError extends Error {
  constructor(
    /** Every refused case; `index` is its place in the list given to loadCases. */
    readonly refusals: { index: number; error: CaseHasGamesError }[],
  ) {
    super(refusals.map(({ error }) => error.message).join('\n'));
    this.name = 'CasesRefusedError';
  }
}

export interface LoadCasesOptions extends LoadCaseOptions {
  /** CASE-037: then retire every active case that is not one of these files. */
  retireOthers?: boolean;
}

export interface LoadCasesResult {
  loaded: LoadCaseResult[];
  /** The ids of the cases retired by `retireOthers`. */
  retired: string[];
}

/**
 * loadCase for several files, in ONE transaction: a stopped deployment (OPS-036) leaves
 * the previous version of the API with exactly the cases it had. Throws a
 * CasesRefusedError listing every refused case, and then writes nothing.
 */
export async function loadCases(
  prisma: PrismaClient,
  jsons: readonly unknown[],
  { imagesDir, resetGames = false, retireOthers = false }: LoadCasesOptions,
): Promise<LoadCasesResult> {
  const files = jsons.map((json) => parseCase(json, imagesDir));
  return prisma.$transaction(
    async (tx) => {
      const loaded: LoadCaseResult[] = [];
      const refusals: CasesRefusedError['refusals'] = [];
      for (const [index, file] of files.entries()) {
        try {
          loaded.push(await importCase(tx, file, resetGames));
        } catch (error) {
          if (!(error instanceof CaseHasGamesError)) {
            throw error;
          }
          // Go on, to report every refusal at once (CASE-031).
          refusals.push({ index, error });
        }
      }
      if (refusals.length > 0) {
        throw new CasesRefusedError(refusals);
      }
      const retired = retireOthers
        ? await retireMissingCases(
            tx,
            files.map(({ id }) => id),
          )
        : [];
      return { loaded, retired };
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );
}

/** The parsed case, or a CaseLoadError with every error of the file (CASE-031). */
function parseCase(json: unknown, imagesDir: string): ParsedCase {
  const errors = validateCase(json, { imagesDir });
  if (errors.length > 0) {
    throw new CaseLoadError('The case file is not valid:', errors);
  }
  return caseSchema.parse(json);
}

/** Throws a CaseHasGamesError when CASE-034 refuses the changes of the file. */
async function importCase(
  tx: Tx,
  file: ParsedCase,
  resetGames: boolean,
): Promise<LoadCaseResult> {
  // The lock makes a game being created wait for the end of the import, so none can
  // appear between the check of CASE-034 and the changes.
  await tx.$queryRaw`SELECT "id" FROM "Case" WHERE "id" = ${file.id} FOR UPDATE`;

  // CASE-036: the turns, conditions, done actions and items cascade.
  const deletedGames = resetGames
    ? (await tx.game.deleteMany({ where: { caseId: file.id } })).count
    : 0;

  const stored = await readStored(tx, file.id);
  if (
    stored !== null &&
    (await tx.game.count({ where: { caseId: file.id } })) > 0
  ) {
    const refused = forbiddenChanges(stored, file);
    if (refused.length > 0) {
      throw new CaseHasGamesError(file.id, refused);
    }
  }

  const written = await writeCase(tx, file, stored);
  const status =
    stored === null ? 'created' : written ? 'updated' : 'unchanged';
  return { id: file.id, status, deletedGames };
}

/**
 * CASE-037: retires the active cases that no longer have a file. Their games are left as
 * they are. Returns the ids of the cases it retired.
 */
async function retireMissingCases(
  tx: Tx,
  fileIds: readonly string[],
): Promise<string[]> {
  const retired = await tx.case.updateManyAndReturn({
    where: { active: true, id: { notIn: [...fileIds] } },
    data: { active: false },
    select: { id: true },
  });
  return retired.map(({ id }) => id).sort();
}

// ---------- The case in the database ----------

const code = { select: { code: true } } as const;

const STORED = {
  actions: {
    include: {
      requires: code,
      requiresItems: code,
      helpedBy: code,
      gives: code,
    },
  },
  items: true,
  endings: { include: { requiresItems: code } },
} as const satisfies Prisma.CaseInclude;

async function readStored(tx: Tx, id: string) {
  const row = await tx.case.findUnique({ where: { id }, include: STORED });
  if (row === null) {
    return null;
  }
  // CASE-035: the ids of the file are the keys.
  const byCode = <T extends { code: string }>(rows: T[]) =>
    new Map(rows.map((entry) => [entry.code, entry]));
  return {
    row,
    actions: byCode(row.actions),
    items: byCode(row.items),
    endings: byCode(row.endings),
  };
}

type StoredCase = NonNullable<Awaited<ReturnType<typeof readStored>>>;

/** The lists are sets: the database keeps no order, and the order means nothing. */
function sameIds(
  stored: readonly { code: string }[],
  ids: readonly string[],
): boolean {
  return isDeepStrictEqual(
    new Set(stored.map((row) => row.code)),
    new Set(ids),
  );
}

// ---------- CASE-034 ----------

/** Every change of the file that a case with games does not allow. */
function forbiddenChanges(stored: StoredCase, file: ParsedCase): CaseError[] {
  const errors: CaseError[] = [];
  const refuse = (path: string[], message: string) =>
    errors.push({ path: formatPath(path), message });
  const checkValue = (path: string[], before: unknown, after: unknown) => {
    if (before !== after) {
      refuse(path, `cannot change from ${String(before)} to ${String(after)}`);
    }
  };
  const checkList = (
    path: string[],
    before: readonly { code: string }[],
    after: readonly string[],
  ) => {
    if (!sameIds(before, after)) {
      const ids = before.map((row) => row.code).sort();
      refuse(
        path,
        `cannot change from ${JSON.stringify(ids)} to ${JSON.stringify([...after].sort())}`,
      );
    }
  };
  const REMOVED = 'cannot be removed or renamed';

  checkValue(['side'], stored.row.side, file.side);
  if (file.action_limit < stored.row.actionLimit) {
    refuse(
      ['action_limit'],
      `cannot be lowered from ${stored.row.actionLimit} to ${file.action_limit}`,
    );
  }
  const actions = new Map(Object.entries(file.actions));
  for (const [id, before] of stored.actions) {
    const after = actions.get(id);
    const path = ['actions', id];
    if (after === undefined) {
      refuse(path, REMOVED);
      continue;
    }
    checkList([...path, 'requires'], before.requires, after.requires);
    checkList(
      [...path, 'requires_items'],
      before.requiresItems,
      after.requires_items,
    );
    checkList([...path, 'helped_by'], before.helpedBy, after.helped_by);
    checkList([...path, 'gives'], before.gives, after.gives);
  }
  const items = new Map(Object.entries(file.items));
  for (const [id, before] of stored.items) {
    const after = items.get(id);
    if (after === undefined) {
      refuse(['items', id], REMOVED);
    } else {
      checkValue(['items', id, 'evidence'], before.evidence, after.evidence);
    }
  }
  const endings = new Map(Object.entries(file.endings));
  for (const [id, before] of stored.endings) {
    const after = endings.get(id);
    if (after === undefined) {
      refuse(['endings', id], REMOVED);
      continue;
    }
    checkValue(['endings', id, 'outcome'], before.outcome, after.outcome);
    checkList(
      ['endings', id, 'requires_items'],
      before.requiresItems,
      after.requires_items,
    );
  }
  return errors;
}

// ---------- Writing ----------

/** True when `row` already holds every value of `data`. */
function holds(row: object, data: object): boolean {
  return Object.entries(data).every(([key, value]) =>
    isDeepStrictEqual((row as Record<string, unknown>)[key], value),
  );
}

/** Writes only what differs from `stored`, and returns false when nothing does. */
async function writeCase(
  tx: Tx,
  file: ParsedCase,
  stored: StoredCase | null,
): Promise<boolean> {
  const caseId = file.id;
  let written = false;

  const caseData = {
    active: true, // CASE-037: a case that has a file is active.
    title: file.title,
    side: file.side,
    actionLimit: file.action_limit,
    intro: file.story.intro,
    truth: file.story.truth,
    aiGuidance: file.story.ai_guidance,
    sceneImage: file.scene.image,
    sceneDescription: file.scene.description,
    sceneDetails: file.scene.details,
    resolutionCharacter: file.resolution.character,
    resolutionImage: file.resolution.image,
    resolutionTone: file.resolution.tone,
  };
  if (stored === null) {
    await tx.case.create({ data: { id: caseId, ...caseData } });
    written = true;
  } else {
    if (!holds(stored.row, caseData)) {
      await tx.case.update({ where: { id: caseId }, data: caseData });
      written = true;
    }
    // Only a case without games gets here with something to remove (CASE-034), and
    // DATA-007 would refuse to delete a row a game still references.
    const removed = (entries: object) => ({
      where: { caseId, code: { notIn: Object.keys(entries) } },
    });
    const counts = [
      await tx.ending.deleteMany(removed(file.endings)),
      await tx.action.deleteMany(removed(file.actions)),
      await tx.item.deleteMany(removed(file.items)),
    ];
    written ||= counts.some(({ count }) => count > 0);
  }

  // DATA-024: every relation is written through the case's own id.
  const key = (id: string) => ({ caseId_code: { caseId, code: id } });
  const refs = (ids: readonly string[]) => ids.map(key);

  for (const [id, item] of Object.entries(file.items)) {
    const data = {
      name: item.name,
      evidence: item.evidence,
      meaning: item.meaning ?? null,
      description: item.description ?? null,
      image: item.image ?? null,
    };
    const before = stored?.items.get(id);
    if (before === undefined) {
      await tx.item.create({ data: { caseId, code: id, ...data } });
    } else if (!holds(before, data)) {
      await tx.item.update({ where: key(id), data });
    } else {
      continue;
    }
    written = true;
  }

  for (const [id, action] of Object.entries(file.actions)) {
    const data = {
      description: action.description,
      aiHint: action.ai_hint ?? null,
      result: action.result,
    };
    const before = stored?.actions.get(id);
    if (before === undefined) {
      await tx.action.create({
        data: {
          caseId,
          code: id,
          ...data,
          requiresItems: { connect: refs(action.requires_items) },
          helpedBy: { connect: refs(action.helped_by) },
          gives: { connect: refs(action.gives) },
        },
      });
    } else if (
      !holds(before, data) ||
      !sameIds(before.requiresItems, action.requires_items) ||
      !sameIds(before.helpedBy, action.helped_by) ||
      !sameIds(before.gives, action.gives)
    ) {
      await tx.action.update({
        where: key(id),
        data: {
          ...data,
          requiresItems: { set: refs(action.requires_items) },
          helpedBy: { set: refs(action.helped_by) },
          gives: { set: refs(action.gives) },
        },
      });
    } else {
      continue;
    }
    written = true;
  }
  // A second pass: an action may require one written after it.
  for (const [id, { requires }] of Object.entries(file.actions)) {
    if (!sameIds(stored?.actions.get(id)?.requires ?? [], requires)) {
      await tx.action.update({
        where: key(id),
        data: { requires: { set: refs(requires) } },
      });
      written = true;
    }
  }

  for (const [id, ending] of Object.entries(file.endings)) {
    const data = {
      outcome: ending.outcome,
      aiHint: ending.ai_hint,
      text: ending.text,
    };
    const before = stored?.endings.get(id);
    if (before === undefined) {
      await tx.ending.create({
        data: {
          caseId,
          code: id,
          ...data,
          requiresItems: { connect: refs(ending.requires_items) },
        },
      });
    } else if (
      !holds(before, data) ||
      !sameIds(before.requiresItems, ending.requires_items)
    ) {
      await tx.ending.update({
        where: key(id),
        data: {
          ...data,
          requiresItems: { set: refs(ending.requires_items) },
        },
      });
    } else {
      continue;
    }
    written = true;
  }
  return written;
}
