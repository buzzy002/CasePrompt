import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PrismaClient } from '../generated/prisma/client.js';
import { parseCaseLoadArgs, runCaseLoad } from './case-load.js';

// Without a database: what case:load refuses before touching it. The imports are tested
// in test/case-load.e2e-spec.ts.

describe('parseCaseLoadArgs', () => {
  it('CASE-030: reads one or more files', () => {
    expect(parseCaseLoadArgs(['a.json', 'b.json'])).toEqual({
      files: ['a.json', 'b.json'],
      all: false,
      resetGames: false,
    });
  });

  it('CASE-036, OPS-036: reads --all and --reset-games, in any order', () => {
    expect(parseCaseLoadArgs(['--all'])).toEqual({
      files: [],
      all: true,
      resetGames: false,
    });
    expect(parseCaseLoadArgs(['--reset-games', 'a.json'])).toEqual({
      files: ['a.json'],
      all: false,
      resetGames: true,
    });
  });

  it('CASE-030: refuses no file, files with --all, or an unknown option', () => {
    expect(parseCaseLoadArgs([])).toBeNull();
    expect(parseCaseLoadArgs(['--reset-games'])).toBeNull();
    expect(parseCaseLoadArgs(['--all', 'a.json'])).toBeNull();
    expect(parseCaseLoadArgs(['a.json', '--force'])).toBeNull();
  });
});

describe('runCaseLoad', () => {
  /** Any use of the database fails the test. */
  const noDatabase = new Proxy({} as PrismaClient, {
    get: (_, key) => {
      throw new Error(`the database was used: ${String(key)}`);
    },
  });
  let casesDir: string;
  let errors: string[];

  beforeEach(() => {
    casesDir = mkdtempSync(join(tmpdir(), 'cases-'));
    errors = [];
  });

  afterEach(() => rmSync(casesDir, { recursive: true, force: true }));

  const run = (args: string[], isProduction = false) =>
    runCaseLoad(noDatabase, parseCaseLoadArgs(args)!, {
      isProduction,
      casesDir,
      log: vi.fn(),
      logError: (line) => errors.push(line),
    });

  it('CASE-036: refuses --reset-games in production, before anything else', async () => {
    expect(await run(['--all', '--reset-games'], true)).toBe(1);
    expect(errors).toEqual([
      '--reset-games is refused when NODE_ENV=production (CASE-036).',
    ]);
  });

  it('CASE-031: prints every error of every file, and loads none of them', async () => {
    const first = join(casesDir, 'first.json');
    const second = join(casesDir, 'second.json');
    writeFileSync(first, '{ "id": ');
    writeFileSync(second, 'null');
    expect(await run(['--all'])).toBe(1);
    expect(errors.some((e) => e.startsWith(`${first}: (root): `))).toBe(true);
    expect(errors.some((e) => e.startsWith(`${second}: (root): `))).toBe(true);
    expect(errors.at(-1)).toMatch(/no case was loaded/);
  });

  it('CASE-037: --all with no cases/ folder is an error, it does not retire every case', async () => {
    rmSync(casesDir, { recursive: true });
    expect(await run(['--all'])).toBe(1);
    expect(errors).toEqual([`case:load failed: no folder ${casesDir}.`]);
  });
});
