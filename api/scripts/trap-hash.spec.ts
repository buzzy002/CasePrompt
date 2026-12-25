import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HASHED_FILES, hashFile, hashPrompts } from './trap-hash.mjs';

describe('trap-hash', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'trap-hash-'));
    HASHED_FILES.forEach((name) => writeFileSync(join(directory, name), 'abc'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true });
  });

  it('AI-071: hashFile gives the SHA-256 of the file', () => {
    // The test vector of FIPS 180-4 for "abc".
    expect(hashFile(join(directory, 'traps.json'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('AI-071, AI-072: hashes both templates and traps.json; changing one changes its hash only', () => {
    const before = hashPrompts(directory);
    expect(Object.keys(before)).toEqual([
      'investigation.txt',
      'resolution.txt',
      'traps.json',
    ]);
    writeFileSync(join(directory, 'resolution.txt'), 'abcd');
    const after = hashPrompts(directory);
    expect(after['resolution.txt']).not.toBe(before['resolution.txt']);
    expect(after['investigation.txt']).toBe(before['investigation.txt']);
    expect(after['traps.json']).toBe(before['traps.json']);
  });
});
