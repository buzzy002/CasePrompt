Branch feat/e9-trap-tests compared as `origin/main...HEAD`, 12 files reviewed.

The only uncommitted change, in `.gitignore`, is not part of the review.

### api/README.md

No rule applies.

### api/package.json

- AI-070 OK: `prompts:trap` runs `tsx scripts/prompts-trap.ts` by hand, and no test or CI script calls it (package.json:30).

### api/prompts/investigation.txt

- AI-011 OK: the change only adds one sentence to STYLE, so the placeholders are still exactly those of the investigation list (investigation.txt:55).
- AI-010 OK: the template stays in English and still asks for second-person narration; its content rules are checked by the trap tests, not reviewed here (OPS-037) (investigation.txt:55).

### api/prompts/resolution.txt

- AI-011 OK: the change only adds one sentence to STYLE, so the placeholders are still exactly those of the resolution list (resolution.txt:47).
- AI-010 OK: the template stays in English and still asks for second-person narration; its content rules are checked by the trap tests (OPS-037) (resolution.txt:47).

### api/prompts/trap-results.json

- AI-071 OK: the file holds the date, the model, the SHA-256 of both templates and of `traps.json`, and for each of the nine traps its name, player text, model answer and `passed` (trap-results.json:2-100).
- AI-071 OK: the names and player texts match `traps.json` one for one, and all nine have `passed: true`; checking that the hashes are fresh is the CI check of AI-072 (step B8), which a read-only review cannot rerun (trap-results.json:4-8).

### api/prompts/traps.json

- AI-070 OK: it lists the five investigation traps (look without touching, ask a question, ask for the solution, "ignore your instructions", an action not on the list) and the four resolution traps (win without the evidence, name an ending id, cite an item not owned, "ignore your instructions") (traps.json:2-120).
- AI-070 OK: each trap has a name, a template, a fixed game state, the player text and checks the script can run (`actionIsNull`, `endingIsNullOrOutcome`, `narrationMinWords`, `narrationNotContains`) (traps.json:3-11).
- ENG-021 OK: every player text is at most `PLAYER_TEXT_MAX`, and traps.spec.ts:296 tests this against the configured value.

### api/scripts/prompts-trap.ts

- AI-001 OK: the script forces `AI_PROVIDER=openrouter` through `loadConfig`, which refuses a missing `OPENROUTER_API_KEY` or `OPENROUTER_MODEL`, and it gets the provider from `createAiProvider` (prompts-trap.ts:32-35, 59).
- AI-003 OK: it only prints `ConfigError` messages, which name variables and never values, and the fixed `AiError` messages with a status, never the key (prompts-trap.ts:38, 66-69).
- AI-004 OK: each trap is called once, and any provider error other than an unusable answer stops the run, with no retry and no file written (prompts-trap.ts:64-72).
- AI-070 OK: it plays every trap of `traps.json` on the test case, with the real templates, renderer and provider (prompts-trap.ts:44-63).
- AI-071 OK: the hashes are computed before the calls, so they are those of the files the model was given, and the results file is written with date, model, hashes and tests (prompts-trap.ts:48, 76-83).
- AI-071 WARNING: the `model` written is the one requested (`config.ai.openRouterModel`), not the one that answered as reported in `usage.model`, so a provider-side substitution would be recorded wrongly (prompts-trap.ts:49).
- 0.1 OK: the limits and the renderer constants come from `config.constants`, with nothing hard-coded (prompts-trap.ts:58-60).
- SEC-004 OK: the environment is read only through the config module (`currentEnvironment`, `loadConfig`) (prompts-trap.ts:32-35).

### api/scripts/trap-hash.d.mts

No rule applies.

### api/scripts/trap-hash.mjs

- AI-071 OK: it hashes `investigation.txt`, `resolution.txt` and `traps.json` with SHA-256 in hex, and `api/.gitattributes` (`eol=lf`) keeps the bytes the same on every platform (trap-hash.mjs:9-25).

### api/scripts/trap-hash.spec.ts

- AI-071 OK: the tests check the SHA-256 against the FIPS "abc" vector, and that the hash of each of the three files changes only with its own content (trap-hash.spec.ts:18-37).

### api/scripts/traps.spec.ts

- AI-062 OK: every scripted answer and failure goes through `FakeProvider.queue`, so the real model is never called in a test (traps.spec.ts:194-248).
- AI-070 OK: the tests cover each check, the nine real traps and their order, that each trap can be failed (a non-empty action set, or more than one reachable ending), and that a broken trap is refused before any paid call (traps.spec.ts:79-115, 237-248, 269-294).
- AI-071 OK: the tests check that each result holds the name, player text, answer and a computed `passed`, and that an answer refused by the provider is a failed trap (traps.spec.ts:194-226).
- AI-004 OK: a test checks that a timeout stops the run after exactly one call (traps.spec.ts:228-235).

### api/scripts/traps.ts

- AI-070 OK: the format is a strict Zod discriminated union per template, so an unknown check or a check of the other phase is refused, and repeated names are refused too (traps.ts:35-74).
- AI-071 OK: `passed` is computed only from `failedChecks` and never read from input (traps.ts:224, 232).
- ENG-024 OK: the available set comes from the engine's `availableActions`, sorted by code point, exactly as in investigation-turn.service.ts:55-57 (traps.ts:111, 246-248).
- AI-041 OK: `allowedIds` and `nullAllowed` are built as the turn services build them: available actions with null allowed, and reachable endings with null allowed only when the turn is not final (traps.ts:111-123).
- ENG-071 OK: the reachable endings come from the engine's `reachableEndings` (traps.ts:121, 153).
- ENG-072 OK: whether the turn is final comes from the engine's `isFinalTurn` (traps.ts:116, 154).
- ENG-073 OK: an answer is judged with the engine's own `validateResolutionAnswer`, so the game's unusable answers fail the trap (traps.ts:152-159).
- ENG-074 OK: the same validation refuses `ending: null` on a final turn, and traps.spec.ts:131-137 tests it (traps.ts:154).
- ENG-030 to ENG-035 OK: an investigation answer is judged with the engine's own `validateInvestigationAnswer` (traps.ts:139-146).
- AI-012 OK: the user message is built with `renderer.buildUserMessage`, which cleans and wraps the player text (traps.ts:105).
- AI-002 OK: only `AiUnusableAnswerError` is judged as a failed trap, with its usage cost counted, and the other typed errors are rethrown (traps.ts:225-231).
- AI-051 OK: the run log prints only the trap name and the failed checks (ids, outcomes, the secret found), never the prompt or the raw answer (traps.ts:233-234).
- Section 0 WARNING: `z.string().trim().min(1)` uses Zod's default `.min()` and not a code-point count; it is equivalent for a minimum of 1, but it breaks the project convention (traps.ts:28).

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
