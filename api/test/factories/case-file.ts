// The case file format of section 2.3, as the factories read it.
//
// Stub: CASE-002 puts the format in a Zod schema, api/src/cases/case.schema.ts,
// which belongs to the loader (steps B4, B6) and does not exist yet. This type only
// describes the shape, it validates nothing: the loader will replace it with the
// schema's inferred type.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Side = 'DEFENCE' | 'PROSECUTION';
export type Outcome = 'WIN' | 'MIXED' | 'LOSS';

export interface CaseFileAction {
  description: string;
  ai_hint?: string;
  requires?: string[];
  requires_items?: string[];
  helped_by?: string[];
  gives?: string[];
  result: string;
}

export interface CaseFileItem {
  name: string;
  evidence?: boolean;
  meaning?: string;
}

export interface CaseFileEnding {
  outcome: Outcome;
  requires_items?: string[];
  ai_hint: string;
  text: string;
}

export interface CaseFile {
  $schema?: string;
  id: string;
  title: string;
  side: Side;
  action_limit: number;
  story: { intro: string; truth: string; ai_guidance: string };
  scene: { image: string; description: string; details?: string[] };
  resolution: { character: string; image: string; tone: string };
  actions: Record<string, CaseFileAction>;
  items: Record<string, CaseFileItem>;
  endings: Record<string, CaseFileEnding>;
}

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
