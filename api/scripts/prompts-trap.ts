// `npm run prompts:trap` (AI-070, AI-071): plays the traps of api/prompts/traps.json
// against the real model, on the test case, and writes api/prompts/trap-results.json.
// Run by hand after changing a file of api/prompts/, never in CI or in a test: every run
// costs one paid call per trap. The checks are described in traps.ts.
import 'dotenv/config';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AiError } from '../src/ai/ai.errors.js';
import { createAiProvider } from '../src/ai/ai.module.js';
import { PromptRenderer } from '../src/ai/prompt.renderer.js';
import { loadTemplates, PROMPTS_DIR } from '../src/ai/prompt.templates.js';
import {
  type AppConfig,
  ConfigError,
  currentEnvironment,
  loadConfig,
} from '../src/config/config.js';
import { caseDataFromFile } from '../test/factories/case-data.js';
import { testCaseFile } from '../test/factories/case-file.js';
import { hashPrompts } from './trap-hash.mjs';
import { parseTraps, runTraps } from './traps.js';

const RESULTS_FILE = join(PROMPTS_DIR, 'trap-results.json');

process.exitCode = await main();

async function main(): Promise<number> {
  let config: AppConfig;
  try {
    // Always the real model, even when api/.env says AI_PROVIDER=fake: the fake one
    // passes every trap. A missing key or model is refused (AI-001).
    config = loadConfig({
      ...currentEnvironment(),
      AI_PROVIDER: 'openrouter',
    });
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message); // names the variables, never their values (AI-003)
      return 1;
    }
    throw error;
  }

  const traps = parseTraps(
    JSON.parse(readFileSync(join(PROMPTS_DIR, 'traps.json'), 'utf8')),
  );
  // Before the calls, so the hashes are those of the files the model was given.
  const hashes = hashPrompts(PROMPTS_DIR);
  const model = config.ai.openRouterModel;
  console.log(`${traps.length} traps, one call each, with ${model}.`);

  let run;
  try {
    run = await runTraps(
      traps,
      {
        caseData: caseDataFromFile(testCaseFile()),
        renderer: new PromptRenderer(loadTemplates(), config.constants),
        provider: createAiProvider(config),
        limits: config.constants,
      },
      console.log,
    );
  } catch (error) {
    if (error instanceof AiError) {
      console.error(
        `${error.message} (${error.name}, status ${error.httpStatus ?? 'none'}) ` +
          'Nothing was written.',
      );
      return 1;
    }
    throw error;
  }

  const { results, costUsd } = run;
  writeFileSync(
    RESULTS_FILE,
    `${JSON.stringify(
      { date: new Date().toISOString(), model, hashes, tests: results },
      null,
      2,
    )}\n`,
  );
  const passed = results.filter((result) => result.passed).length;
  console.log(
    `${passed}/${results.length} passed, cost $${costUsd.toFixed(6)}. ` +
      'Results in prompts/trap-results.json.',
  );
  return passed === results.length ? 0 : 1;
}
