import { existsSync } from 'node:fs';
import type { PrismaClient } from '../generated/prisma/client.js';
import {
  CASES_DIR,
  imagesDirOf,
  listCaseFiles,
  readCaseFile,
} from './case-files.js';
import {
  CasesRefusedError,
  loadCases,
  type LoadCasesResult,
} from './case.loader.js';

/** The arguments of `npm run case:load` (CASE-030, CASE-036, OPS-036). */
export interface CaseLoadArgs {
  /** The files to load; empty with `all`. */
  files: string[];
  /** Load every case file, then retire the cases without one (CASE-037). */
  all: boolean;
  resetGames: boolean;
}

export const CASE_LOAD_USAGE =
  'Usage: npm run case:load -- <file...> [--reset-games]\n' +
  '       npm run case:load -- --all [--reset-games]';

/** Parses the command line, or returns null when it is not valid. */
export function parseCaseLoadArgs(
  argv: readonly string[],
): CaseLoadArgs | null {
  const files = argv.filter((arg) => !arg.startsWith('--'));
  const options = argv.filter((arg) => arg.startsWith('--'));
  if (options.some((o) => o !== '--all' && o !== '--reset-games')) {
    return null;
  }
  const all = options.includes('--all');
  // Either files or --all: retiring cases is never a side effect of loading one file.
  if (all === files.length > 0) {
    return null;
  }
  return { files, all, resetGames: options.includes('--reset-games') };
}

export interface CaseLoadOptions {
  /** NODE_ENV=production, from the config module (CASE-036). */
  isProduction: boolean;
  /** Default: cases/ (CASE-001). Only tests pass another folder. */
  casesDir?: string;
  log?: (line: string) => void;
  logError?: (line: string) => void;
}

/**
 * `npm run case:load` (CASE-030). Checks every file, then imports them all in one
 * transaction (CASE-033). Returns the exit code: non-zero when a file is invalid or
 * refused, and then no case is loaded or retired (OPS-036).
 */
export async function runCaseLoad(
  prisma: PrismaClient,
  { files, all, resetGames }: CaseLoadArgs,
  {
    isProduction,
    casesDir = CASES_DIR,
    log = console.log,
    logError = console.error,
  }: CaseLoadOptions,
): Promise<number> {
  if (resetGames && isProduction) {
    logError('--reset-games is refused when NODE_ENV=production (CASE-036).');
    return 1;
  }
  // A missing folder is a broken deployment, not a request to retire every case.
  if (all && !existsSync(casesDir)) {
    logError(`case:load failed: no folder ${casesDir}.`);
    return 1;
  }

  // CASE-022: always the images of cases/, wherever the file is.
  const imagesDir = imagesDirOf(casesDir);
  const cases = (all ? listCaseFiles(casesDir) : files).map((path) => ({
    path,
    ...readCaseFile(path, imagesDir),
  }));
  const invalid = cases.flatMap(({ path, errors }) =>
    errors.map((error) => `${path}: ${error.path}: ${error.message}`),
  );
  if (invalid.length > 0) {
    invalid.forEach((line) => logError(line));
    logError(
      `case:load failed: ${invalid.length} error(s), no case was loaded.`,
    );
    return 1;
  }

  let result: LoadCasesResult;
  try {
    result = await loadCases(
      prisma,
      cases.map(({ json }) => json),
      { imagesDir, resetGames, retireOthers: all },
    );
  } catch (error) {
    if (!(error instanceof CasesRefusedError)) {
      throw error;
    }
    for (const { index, error: refusal } of error.refusals) {
      logError(`${cases[index].path}: ${refusal.message}`);
    }
    logError(
      `case:load failed: ${error.refusals.length} case(s) refused, no case was changed.`,
    );
    return 1;
  }

  for (const { id, status, deletedGames } of result.loaded) {
    const games = resetGames ? `, ${deletedGames} game(s) deleted` : '';
    log(`case ${id}: ${status}${games}`);
  }
  for (const id of result.retired) {
    log(`case ${id}: retired, it has no file`);
  }
  log(`case:load done: ${result.loaded.length} case file(s).`);
  return 0;
}
