#!/usr/bin/env node
// The CI check of the trap-test results (AI-072), run by .github/workflows/trap-check.yml:
//
//   node scripts/check-traps.mjs [directory]     (default: api/prompts/)
//
// Fails unless trap-results.json is there, holds the hashes of the templates and of
// traps.json as they are on disk, and has only passed tests. It only reads files and never
// calls the model. Node built-ins only, so CI needs no `npm ci`: never import the trap
// script here, it loads the configuration and OpenRouter.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { HASHED_FILES, hashFile } from './trap-hash.mjs';

const RESULTS_FILE = 'trap-results.json';
const PROMPTS_DIR = join(import.meta.dirname, '..', 'prompts');
const RUN_AGAIN =
  'run `npm run prompts:trap` in api/ and commit the trap-results.json it writes';

/** AI-072: one message per failure. An empty list means that the results are fresh and passing. */
export function checkTraps(directory) {
  const resultsPath = join(directory, RESULTS_FILE);
  if (!existsSync(resultsPath)) {
    return [`${RESULTS_FILE} is missing: ${RUN_AGAIN}.`];
  }
  let results;
  try {
    results = JSON.parse(readFileSync(resultsPath, 'utf8'));
  } catch {
    return [`${RESULTS_FILE} is not valid JSON: ${RUN_AGAIN}.`];
  }

  const failures = [];
  for (const name of HASHED_FILES) {
    const path = join(directory, name);
    if (!existsSync(path)) {
      failures.push(`${name} is missing.`);
    } else if (results?.hashes?.[name] !== hashFile(path)) {
      failures.push(
        `${name} is not the file the traps were run on (its SHA-256 differs from ${RESULTS_FILE}): ${RUN_AGAIN}.`,
      );
    }
  }

  const tests = results?.tests;
  if (!Array.isArray(tests) || tests.length === 0) {
    failures.push(`${RESULTS_FILE} holds no trap test: ${RUN_AGAIN}.`);
  } else {
    tests.forEach((test, index) => {
      // Anything but true fails: a missing `passed` proves nothing.
      if (test?.passed !== true) {
        failures.push(
          `The trap test "${test?.name ?? `number ${index + 1}`}" did not pass: fix the template, then ${RUN_AGAIN}.`,
        );
      }
    });
  }
  return failures;
}

function main([directory = PROMPTS_DIR]) {
  const failures = checkTraps(directory);
  if (failures.length > 0) {
    failures.forEach((failure) => console.error(failure));
    return 1;
  }
  console.log('The trap-test results are fresh and all passed (AI-072).');
  return 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  process.exitCode = main(process.argv.slice(2));
}
