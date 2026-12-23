// The test case file (section 2.2), as the factories read it. Its format is the Zod
// schema of the case validator (CASE-002).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CaseFile } from '../../src/cases/case.schema.js';

export type { CaseFile };

const FIXTURES_DIR = join(import.meta.dirname, '..', 'fixtures');

/** The test case (section 2.2, id "test-office"). Never in cases/ (CASE-001, OPS-036). */
export const TEST_CASE_FILE = join(FIXTURES_DIR, 'test-case.json');

/** The images of the test case: the imagesDir of every check or load of it (CASE-022). */
export const TEST_IMAGES_DIR = join(FIXTURES_DIR, 'images');

/** Reads a case file (UTF-8 JSON, CASE-001). */
export function readCaseFile(path: string): CaseFile {
  return JSON.parse(readFileSync(path, 'utf8')) as CaseFile;
}

/** A fresh copy of the test case, safe to modify in a test. */
export function testCaseFile(): CaseFile {
  return readCaseFile(TEST_CASE_FILE);
}
