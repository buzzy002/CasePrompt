Branch feat/b2-test-infra compared with `origin/main...HEAD` (`reviews/` excluded): 26 files reviewed.

### api/.env.example

- SEC-004 OK: the new `SEED_PASSWORD` is listed with a comment, and its only value is a default marked as for local development only, not a production value (.env.example:38-43).
- 0.1 OK: `SEED_PASSWORD` is a seed setting, not a tunable constant, and the 0.1 block is unchanged (.env.example:45-80).

### api/README.md

No rule applies.

### api/package-lock.json

No rule applies.

### api/package.json

No rule applies.

### api/prisma.config.ts

- SEC-004 OK: the only change adds the seed command, and `DATABASE_URL` still comes from the environment (prisma.config.ts:11, 14).

### api/prisma/seed.spec.ts

- CASE-001 OK: tests check that only `cases/*.json` minus `case.schema.json` are listed, that a missing or empty folder loads no case, and that a file not named after its id is refused (seed.spec.ts:42, 87, 122, 142).
- SEC-005 OK: a test checks that seeded accounts get a hash at the library's default cost (`ln=17`), never the password itself (seed.spec.ts:104-118).
- Section 0 OK: the test uses `vi.fn()` and English names, and needs no length counting.

### api/prisma/seed.ts

- CASE-001 OK: the seed reads only `cases/*.json` minus `case.schema.json`, refuses a file whose name differs from its id, and never reads the fixtures (seed.ts:40-48, 91-94).
- CASE-022 OK: cases from `cases/` are checked against the images in `cases/images/` (seed.ts:88, 99).
- SEC-005 OK: passwords are hashed with the default `PasswordHasher` at its default slow cost (seed.ts:66, 76).
- SEC-008 / PRIV-001 OK: the seed logs only email, role and case id, never the password (seed.ts:69, 79, 96, 100).
- 0.1 / SEC-004 OK: settings come only from `loadSeedConfig` in the config module, and the seed refuses to run in production (seed.ts:61-63, 107).
- DATA-003 OK: seeded cases keep the file's own id as `Case.id` (seed.ts:99).
- CASE-023 WARNING: until steps B4/B6 the seed writes cases through the test factory `createCase`, so a file in `cases/` that breaks the shape or design rules of 2.4 (CASE-010, CASE-023 to CASE-029) is still written to the development database; this is a known stub and breaks no rule (seed.ts:99).

### api/src/config/config.spec.ts

- Section 0 OK: tests check that `SEED_PASSWORD` is never trimmed, that a value of spaces only is refused, and that length is counted in code points (8 emoji pass) (config.spec.ts:212-246).
- SEC-004 OK: a test checks that error messages name the variable and never its value (config.spec.ts:255-265).

### api/src/config/config.ts

- Section 0 OK: `SEED_PASSWORD` is measured with `codePointLength` and never trimmed, and a blank value is refused instead of being replaced by the default (config.ts:216-221, 232-241).
- 0.1 OK: the seed's settings and the development default are parsed in the config module itself, and no 0.1 constant changes (config.ts:202-248).
- SEC-004 OK: `loadSeedConfig` requires `DATABASE_URL` and `ConfigError` names variables, never values (config.ts:214, 235-241).

### api/test/factories/ai-call.spec.ts

- DATA-008 OK: a test checks that `costEur` is `costUsd × rate`, rounded half-up to 8 decimals (ai-call.spec.ts:5-11).

### api/test/factories/ai-call.ts

- DATA-008 OK: `costEur` is computed from `costUsd` and `USD_TO_EUR_RATE` with `ROUND_HALF_UP`, and a given `costEur` is refused unless `unsafe` (ai-call.ts:42-47, 95-100, 121-123).
- DATA-021 OK: a `FINISHED` phase is refused, and a finished game logs its calls in `RESOLUTION` by default (ai-call.ts:101-112).
- DATA-022 OK: the factory enforces "`failureKind` null if and only if success" and "`costEur` null if and only if `costUsd` null", and simulated calls carry no usage (ai-call.ts:113-120, 131-133).
- AI-063 OK: simulated calls are failures, allowed only for an administrator's games (ai-call.ts:127-139).
- 0.1 OK: the rate is read from `testConfig().constants`, never hard-coded (ai-call.ts:53).

### api/test/factories/case-data.ts

- CASE-035 / DATA-004 OK: `loadCaseData` maps every relation to file ids (`code`), never database UUIDs (case-data.ts:13-83).
- Section 2.3 OK: `caseDataFromFile` trims every string, as the loader will (case-data.ts:86-138).

### api/test/factories/case-file.ts

- CASE-001 OK: the test case and its images live in `api/test/fixtures/`, never in `cases/` (case-file.ts:50-56).
- DATA-002 OK: `Side` and `Outcome` use capital enum values (case-file.ts:10-11).

### api/test/factories/case.ts

- DATA-003 OK: by default the factory adds a random suffix to the case id for unique test data, which still matches the case-id pattern and length of 2.3, and the seed passes the file's own id (case.ts:42, 97-98).
- CASE-035 OK: file ids are stored as `code` (case.ts:127, 145, 176).
- DATA-024 / CASE-020 / CASE-021 OK: every reference is checked against the same file before writing, and links connect only rows created in this case's transaction (case.ts:54-83, 136-170, 180).
- CASE-003 / CASE-022 OK: the image name is checked against the 2.3 pattern before any disk access, then looked up in the `imagesDir` parameter (case.ts:47-53).
- CASE-033 OK: everything is written in one transaction (case.ts:104).
- Section 0 / 2.3 OK: strings are stored trimmed, and the id length is counted with `codePointLength` (case.ts:42, 108-182).

### api/test/factories/db.ts

- 0.1 OK: `testConfig` and `defaultConstants` read the constants through `loadConfig`, and only placeholder secrets are filled in (db.ts:48-67).
- DATA-006 / DATA-007 OK: cleanup deletes only the test's rows, users first so that games cascade before the Restrict references are removed, and never truncates (db.ts:94-102).

### api/test/factories/factories.e2e-spec.ts

- ENG-001 to ENG-007 / DATA-005 OK: every game a factory writes is checked with `assertGameInvariants`, including rejection of foreign items and of rising counters (factories.e2e-spec.ts:277, 283, 361, 390, 482-525).
- ENG-010 OK: a test checks the starting state of a new game (factories.e2e-spec.ts:266-279).
- DATA-020 to DATA-024 OK: the factory checks are tested, including condition positions 1..n, `FINISHED`/resolution turns, call-log nullability, simulated failures of non-admins, and same-case relations (factories.e2e-spec.ts:108, 159, 349, 578, 635-724).
- Section 0 OK: each test uses unique data (`randomUUID` emails and case ids) and deletes only its own rows (factories.e2e-spec.ts:48-54, 227).

### api/test/factories/game.ts

- ENG-010 OK: defaults are `INVESTIGATION`, empty done/items/conditions, `actionsLeft = actionLimit`, `resolutionTurnsLeft = RESOLUTION_TURN_LIMIT`, `unusableAnswers = 0` and no ending (game.ts:156-165, 199).
- ENG-001 / ENG-003 OK: done actions are applied in order, unknown or repeated ones are refused even when `unsafe`, and unmet `requires`/`requires_items` are refused (game.ts:91-116).
- ENG-004 OK: conditions are trimmed, then checked for duplicates, count and code-point length from the config module (game.ts:137-153).
- ENG-005 / ENG-006 / ENG-007 OK: negative counters, an ending or `finishedAt` that does not match the phase, and an ending whose items are not owned are all refused (game.ts:166-230).
- DATA-005 OK: items and endings are looked up only in the game's own case (game.ts:127-133, 199-208).
- DATA-004 / DATA-020 OK: `done` is written as `GameAction`, items as `GameItem`, and conditions as `Condition` with positions 1..n (game.ts:250-267).

### api/test/factories/index.ts

No rule applies.

### api/test/factories/invariants.spec.ts

- ENG-001 to ENG-007 OK: there are unit tests for each invariant, including duplicate done rows, actions replayed in `doneAt` order, conditions measured in code points after trimming, and rising counters (invariants.spec.ts:60-265).
- DATA-005 OK: tests cover a foreign done action, item, ending and turn action (invariants.spec.ts:70-78, 267-293).

### api/test/factories/invariants.ts

- ENG-001 to ENG-007 OK: the stored game is mapped to a `GameState` and checked with the engine's own `checkInvariants`, with duplicate rows (ENG-001) and counters that rise between two states (ENG-005) checked on top (invariants.ts:132-166).
- ENG-003 OK: done actions are replayed in `doneAt` order before checking (invariants.ts:70-102, 108).
- DATA-005 OK: rows of another case are renamed `caseId/code` so the engine cannot find them in the game's case, and foreign done or turn actions are reported (invariants.ts:60-62, 143-156).
- DATA-004 / DATA-020 OK: the state is read from `GameAction`, `GameItem` and `Condition` rows in ascending `position` (invariants.ts:173-207).
- 0.1 OK: limits come from `testConfig().constants` (invariants.ts:231).

### api/test/factories/turn.ts

- ENG-055 OK: the turn number is the game's highest number + 1, starting at 1, inside one transaction (turn.ts:54, 123-127).
- ENG-021 / ENG-035 OK: text and narration are trimmed and measured in code points against `PLAYER_TEXT_MAX` / `NARRATION_MAX` from the config module (turn.ts:65-79).
- DATA-021 OK: a `FINISHED` turn and a resolution turn with an action are both refused (turn.ts:81-87).
- DATA-005 OK: the triggered action is looked up by `(caseId, code)` in the game's own case (turn.ts:102-110).

### api/test/factories/user.ts

- DATA-023 OK: a simulated failure on a user who is not an `ADMINISTRATOR` is refused unless `unsafe` (user.ts:40-45).
- SEC-005 OK: a real `PasswordHasher` hash is stored; the lower cost is limited to the test factory, and the algorithm stays the library's (user.ts:16, 51).
- API-020 OK: emails are stored trimmed and lowercased (user.ts:48-50).

### api/test/fixtures/images/test-court.png

- CASE-003 OK: the name matches the image pattern of 2.3, and the file sits outside `cases/` as a test fixture (CASE-001, CASE-022).

### api/test/fixtures/images/test-office.png

- CASE-003 OK: the name matches the image pattern of 2.3, and the file sits outside `cases/` as a test fixture (CASE-001, CASE-022).

### api/test/fixtures/test-case.json

- CASE-001 OK: the fixture is under `api/test/fixtures/`, not `cases/`, so it is not a case file and is never seeded or deployed (test-case.json:3).
- DATA-002 / section 0 OK: all text is in English, and `DEFENCE`, `WIN`, `MIXED` and `LOSS` are in capitals (test-case.json:5, 54, 60, 66).
- CASE-023 to CASE-029 OK: all 4 actions are reachable, `action_limit` 6 ≥ 4, every item is given, `convicted` has no `requires_items`, there is a `WIN` ending, and endings are distinct (test-case.json:6, 22-70).

### docs/SPEC.md

No rule applies.

### Repository checks

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
