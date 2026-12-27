// The hashes of the trap tests (AI-071), shared by `npm run prompts:trap` and the CI
// check of AI-072. Plain JavaScript with Node built-ins only and no configuration, so CI
// can import it without `npm ci`.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The files of api/prompts/ whose hash trap-results.json holds (AI-071). */
export const HASHED_FILES = [
  'investigation.txt',
  'resolution.txt',
  'traps.json',
];

/** The SHA-256 of a file, in hexadecimal. api/.gitattributes keeps the same line ends everywhere. */
export function hashFile(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/** The hash of every file of HASHED_FILES, by file name. */
export function hashPrompts(directory) {
  return Object.fromEntries(
    HASHED_FILES.map((name) => [name, hashFile(join(directory, name))]),
  );
}
