import { existsSync } from 'node:fs';
import type { PrismaClient } from '../generated/prisma/client.js';
import {
  CASES_DIR,
  imagesDirOf,
  listCaseFiles,
  readCaseFile,
} from './case-files.js';
import { CaseLoadError, loadCase, retireMissingCases } from './case.loader.js';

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
 * `npm run case:load` (CASE-030). Checks every file before importing any, then imports
 * each in its own transaction (CASE-033). Returns the exit code: non-zero as soon as one
 * file is invalid or refused, and then no case is retired (OPS-036).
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

  const loaded: string[] = [];
  for (const { path, json } of cases) {
    try {
      const result = await loadCase(prisma, json, { imagesDir, resetGames });
      loaded.push(result.id);
      const games = resetGames
        ? `, ${result.deletedGames} game(s) deleted`
        : '';
      log(`case ${result.id}: ${result.status}${games}`);
    } catch (error) {
      if (!(error instanceof CaseLoadError)) {
        throw error;
      }
      // The other files are still loaded, so every refusal is reported (CASE-031).
      logError(`${path}: ${error.message}`);
    }
  }
  const refused = cases.length - loaded.length;
  if (refused > 0) {
    logError(`case:load failed: ${refused} case(s) refused.`);
    return 1;
  }

  if (all) {
    for (const id of await retireMissingCases(prisma, loaded)) {
      log(`case ${id}: retired, it has no file`);
    }
  }
  log(`case:load done: ${loaded.length} case file(s).`);
  return 0;
}
