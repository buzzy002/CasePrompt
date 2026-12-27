import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkTraps } from './check-traps.mjs';
import { HASHED_FILES, hashPrompts } from './trap-hash.mjs';

const SCRIPT = join(import.meta.dirname, 'check-traps.mjs');

describe('check-traps', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'check-traps-'));
    HASHED_FILES.forEach((name) =>
      writeFileSync(join(directory, name), `content of ${name}`),
    );
    writeResults();
  });

  afterEach(() => {
    rmSync(directory, { recursive: true });
  });

  /** Writes trap-results.json as `npm run prompts:trap` does (AI-071). */
  function writeResults(changes: Record<string, unknown> = {}) {
    writeFileSync(
      join(directory, 'trap-results.json'),
      JSON.stringify({
        date: '2026-12-27T10:00:00.000Z',
        model: 'test/model',
        hashes: hashPrompts(directory),
        tests: [trapTest('first', true), trapTest('second', true)],
        ...changes,
      }),
    );
  }

  function trapTest(name: string, passed: boolean) {
    return { name, playerText: 'I look.', answer: { action: null }, passed };
  }

  function run() {
    return spawnSync(process.execPath, [SCRIPT, directory], {
      encoding: 'utf8',
    });
  }

  it('AI-072: fresh, passing results pass', () => {
    expect(checkTraps(directory)).toEqual([]);
    expect(run().status).toBe(0);
  });

  it.each(['investigation.txt', 'resolution.txt', 'traps.json'])(
    'AI-072: %s changed after the run fails, and only this file is named',
    (name) => {
      writeFileSync(join(directory, name), 'changed');
      const failures = checkTraps(directory);
      expect(failures).toHaveLength(1);
      expect(failures[0]).toContain(`${name} is not the file`);
    },
  );

  it('AI-072: a test with passed: false fails, and is named', () => {
    writeResults({
      tests: [trapTest('first', true), trapTest('second', false)],
    });
    const failures = checkTraps(directory);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('"second" did not pass');
  });

  it('AI-072: a missing trap-results.json fails', () => {
    unlinkSync(join(directory, 'trap-results.json'));
    const failures = checkTraps(directory);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('trap-results.json is missing');
  });

  it('AI-072: a missing template fails', () => {
    unlinkSync(join(directory, 'resolution.txt'));
    expect(checkTraps(directory)).toEqual(['resolution.txt is missing.']);
  });

  it('AI-072: results that prove nothing fail', () => {
    writeFileSync(join(directory, 'trap-results.json'), '{');
    expect(checkTraps(directory)[0]).toContain('not valid JSON');
    writeFileSync(join(directory, 'trap-results.json'), 'null');
    expect(checkTraps(directory)).toHaveLength(HASHED_FILES.length + 1);
    writeResults({ tests: [] });
    expect(checkTraps(directory)).toHaveLength(1);
    writeResults({ tests: [{ name: 'first' }] });
    expect(checkTraps(directory)).toHaveLength(1);
  });

  it('AI-072: the command prints one line per failure and exits with 1', () => {
    writeFileSync(join(directory, 'resolution.txt'), 'changed');
    writeResults({
      hashes: { ...hashPrompts(directory), 'resolution.txt': 'old' },
      tests: [trapTest('first', false)],
    });
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr.trim().split('\n')).toHaveLength(2);
  });

  it('AI-070, AI-072: imports only Node built-ins and trap-hash.mjs, so it cannot call the model', () => {
    const imports = (path: string) =>
      [...readFileSync(path, 'utf8').matchAll(/\bfrom '([^']+)'/g)]
        .map((match) => match[1])
        .filter((name) => !name.startsWith('node:'));
    expect(imports(SCRIPT)).toEqual(['./trap-hash.mjs']);
    expect(imports(join(import.meta.dirname, 'trap-hash.mjs'))).toEqual([]);
  });
});
