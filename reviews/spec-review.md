Branch feat/b2-engine-case compared as `origin/main...HEAD`. I reviewed 5 files.

Note: the task says the E2/E3 engine tests (`src/engine/*.spec.ts`) were adapted, but none of them is in the diff. I read them all. They still hold with the new fixture: they use only action, item and ending ids, and those keep their order. `action_limit` is 20 in the old copy and in the new fixture.

### api/src/ai/prompt.renderer.spec.ts

- Section 0 OK: everything is in English, and enum values are in capitals (`DEFENCE`, `WIN`, `MIXED`, `LOSS`) at prompt.renderer.spec.ts:233 and :259-261.
- 0.1 OK: the limits are the test's own non-default values, passed to the renderer, so a hard-coded limit would be caught; the changed lines add no configuration constant (prompt.renderer.spec.ts:15-20).
- AI-015 OK: expected values for `available_actions`, `done_actions`, `items_owned` and `reachable_endings` are now built from the fixture with `actionOf`/`itemOf`/`endingOf`, keeping the format `- <id>: <description> | hint: … | helped by: …` and the sorting by id (prompt.renderer.spec.ts:52-54, :63, :116-119, :135-138, :258-262).
- AI-015 / AI-011 OK: a new test removes `search_drawer`'s `ai_hint` and checks that it is written `hint: (none)`, a fallback the fixture texts no longer exercise (prompt.renderer.spec.ts:122-130).
- AI-021 / ENG-025 OK: for unreached actions the test now also checks that the description and result stay out of the prompt, not only the ids; it also checks the name and meaning of the unowned letter (prompt.renderer.spec.ts:186-193).
- AI-020 OK: the name of the unowned `helped_by` key is taken from the fixture, and none of the fixture texts that do reach the prompt contain it (prompt.renderer.spec.ts:204-209).
- AI-030 / AI-031 OK: the evidence counts, `items_owned`, and the absence of the unreachable ending, the unowned item, every action, the scene and the ending text are all checked against the fixture's values (prompt.renderer.spec.ts:244-251, :294-316).
- PRIV-002 OK: the test that extra personal fields are ignored is unchanged (prompt.renderer.spec.ts:211-221).

### api/test/factories/factories.e2e-spec.ts

- Section 0 OK: the changed lines are in English and use only the enum values in capitals.
- DATA-024 OK: the test now also checks the new relation `read_letter.gives = [key]`, which links rows of the same case, plus `requiresItems = [letter]` (factories.e2e-spec.ts:177-179, :188-197).
- CASE-035 / DATA-003 OK: the expected action codes follow the renamed action through `ALL_DONE`, and `actionLimit` follows the fixture's value of 20 (factories.e2e-spec.ts:86, :127-129, :143).
- ENG-002 / ENG-090 OK: with all actions done, the owned items are still key, knife and letter, each stored once. The key is gained when `search_drawer` is done, not again when `read_letter` gives it (factories.e2e-spec.ts:283-305; game.ts:111-115).
- ENG-003 OK: doing `read_letter` before the letter is owned is still refused with ENG-003 alone, and no game is written (factories.e2e-spec.ts:320-331).

### api/test/factories/invariants.spec.ts

- ENG-002 / ENG-003 OK: the `requires_items` case now owns the key that `read_letter` gives, so ENG-002 holds and the only violation reported is the intended ENG-003 one (invariants.spec.ts:116-132).
- ENG-001 to ENG-007 and DATA-005 OK: the rest of the suite is unchanged and still built on `caseDataFromFile(testCaseFile())` (invariants.spec.ts:17).

### api/test/fixtures/engine-case.ts

- ENG-001 to ENG-007 OK: the invariant suite still runs after every simulated turn on the same structure (4 actions in the same order, `action_limit` 20), now taken from the file (engine-case.ts:16; simulation.spec.ts:128).
- DATA-005 OK: the engine tests that refuse a foreign action, ending or item are unchanged and still pass with the new data (apply-turn.spec.ts:89, :140; src/engine/invariants.spec.ts:58, :65).
- 0.1 OK: `testLimits` and `RESOLUTION_TURNS` are deliberately non-default test values passed to the engine; nothing here is read in place of the config module (engine-case.ts:19-25).
- Section 0 OK: `caseDataFromFile` trims every string, as the loader stores them (2.3), and the import has no runtime dependency on Prisma (case-data.ts:5-7, :86-138).
- CASE-001 WARNING: until the B4/B6 loader exists, the engine and prompt tests read the fixture through an unchecked `JSON.parse(...) as CaseFile`, so a mistyped key such as `"require"` would silently become an empty list instead of failing (engine-case.ts:16; case-file.ts:59-61). The loader's validation should be called on the fixture once it lands.

### api/test/fixtures/test-case.json

- CASE-001 OK: this is a test fixture outside `cases/`, so it is not a case file for `case:check` or deployment. Its validation through the loader is owed to B4/B6, which do not exist yet.
- CASE-024 OK: `action_limit` 20 is at least the 4 actions, as in the example of 2.2 (test-case.json:6).
- CASE-023 / CASE-025 / CASE-026 OK: all 4 actions are reachable (`read_letter` after `open_chest` gives the letter), every item is given by some action, and `read_letter` requires the letter while giving the key, not the same item (test-case.json:41-46).
- CASE-011 / CASE-020 / CASE-021 OK: every id matches `^[a-z][a-z0-9_]{0,49}$`, no id is used in two dictionaries, and every reference points to an existing action or item (test-case.json:22-71).
- CASE-027 / CASE-028 / CASE-029 OK: `convicted` has no `requires_items`, `acquitted` is a `WIN`, and the three endings have different item sets (test-case.json:53-71).
- CASE-003 / CASE-022 OK: the image fields are plain file names, and `test-office.png` and `test-court.png` exist in `api/test/fixtures/images/` (test-case.json:13, :19).
- 2.3 / Section 0 OK: every new string is English and within its length limit; `outcome` and `side` values are in capitals.
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
