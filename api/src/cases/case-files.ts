import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { caseJsonSchema } from './case.schema.js';
import {
  type CaseError,
  duplicateKeyErrors,
  formatPath,
  validateCase,
} from './case.validate.js';

/** CASE-001: `cases/`, from `api/src/cases/` and from `api/dist/cases/` alike. */
export const CASES_DIR = join(import.meta.dirname, '../../../cases');

/** CASE-001: in cases/, the one JSON file that is not a case file. */
export const CASE_SCHEMA_FILE = 'case.schema.json';

/** CASE-003: the folder of the images, in cases/. */
const IMAGES_SUBFOLDER = 'images';

/** CASE-003, CASE-022: the images of the case files of `casesDir`. */
export function imagesDirOf(casesDir: string): string {
  return join(casesDir, IMAGES_SUBFOLDER);
}

const ROOT = formatPath([]);

/** CASE-001: every cases/*.json except the schema; subfolders are not read. */
export function listCaseFiles(casesDir: string): string[] {
  if (!existsSync(casesDir)) {
    return [];
  }
  return readdirSync(casesDir, { withFileTypes: true })
    .filter(
      (entry) =>
        !entry.isDirectory() &&
        entry.name.endsWith('.json') &&
        entry.name !== CASE_SCHEMA_FILE,
    )
    .map((entry) => join(casesDir, entry.name))
    .sort();
}

/**
 * Reads one case file, with every error it has: it must be readable UTF-8 JSON named
 * after its id (CASE-001), and pass the rules of 2.4 (validateCase). `json` is only
 * worth using when there is no error.
 */
export function readCaseFile(
  path: string,
  imagesDir: string,
): { json: unknown; errors: CaseError[] } {
  let text: string;
  let json: unknown;
  try {
    // `fatal` refuses bytes that are not UTF-8, instead of replacing them.
    text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
    // Strict JSON: no comments, no trailing commas.
    json = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      json: undefined,
      errors: [{ path: ROOT, message: `cannot read the file: ${reason}` }],
    };
  }

  const errors = [
    ...duplicateKeyErrors(text),
    ...validateCase(json, { imagesDir }),
  ];
  const id = (json as { id?: unknown } | null)?.id;
  if (typeof id === 'string' && basename(path) !== `${id}.json`) {
    errors.push({
      path: 'id',
      message: `the file name must equal the id: expected ${JSON.stringify(`${id}.json`)}`,
    });
  }
  return { json, errors };
}

/** CASE-002: true when the committed JSON Schema is the one of the Zod schema. */
export function isCaseSchemaFresh(casesDir: string): boolean {
  const path = join(casesDir, CASE_SCHEMA_FILE);
  return (
    existsSync(path) &&
    // A Windows checkout may have changed the line ends.
    readFileSync(path, 'utf8').replaceAll('\r\n', '\n') === caseJsonSchema()
  );
}

export interface CaseCheckOptions {
  /** Default: cases/ (CASE-001). Only tests pass another folder. */
  casesDir?: string;
  log?: (line: string) => void;
  logError?: (line: string) => void;
}

/**
 * `npm run case:check -- <file...>` (CASE-030), every case file by default. Prints every
 * error as `<file>: <path>: <message>` (CASE-031) and returns the exit code. Having no
 * case file at all is not an error.
 */
export function runCaseCheck(
  files: readonly string[],
  {
    casesDir = CASES_DIR,
    log = console.log,
    logError = console.error,
  }: CaseCheckOptions = {},
): number {
  let errorCount = 0;
  const report = (file: string, { path, message }: CaseError) => {
    errorCount += 1;
    logError(`${file}: ${path}: ${message}`);
  };

  if (!isCaseSchemaFresh(casesDir)) {
    report(join(casesDir, CASE_SCHEMA_FILE), {
      path: ROOT,
      message: 'missing or out of date, run "npm run case:schema"',
    });
  }

  const paths = files.length > 0 ? files : listCaseFiles(casesDir);
  for (const file of paths) {
    // CASE-022: always the images of cases/, wherever the file is.
    const { errors } = readCaseFile(file, imagesDirOf(casesDir));
    errors.forEach((error) => report(file, error));
  }

  if (errorCount > 0) {
    logError(`case:check failed: ${errorCount} error(s).`);
    return 1;
  }
  log(
    paths.length === 0
      ? 'case:check passed: no case file.'
      : `case:check passed: ${paths.length} case file(s).`,
  );
  return 0;
}
