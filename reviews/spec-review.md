Branch feat/b2-test-infra compared as `origin/main...HEAD`. I reviewed 25 files and found no blockers, no missing tests and 3 warnings. There are no uncommitted changes. Note: the branch was cut before E2 and E3 were merged into `main`, so `main` now contains `api/src/engine/` and `api/test/fixtures/engine-case.ts`, which this branch does not have.

### api/.env.example

- SEC-004 OK: `SEED_PASSWORD` is listed with a comment, an empty value and its default marked as local development only (.env.example:38-43).
- 0.1 OK: the new variable is a seed setting, not a tunable constant, and it is parsed by the config module (.env.example:43).

### api/README.md

No rule applies.

### api/package-lock.json

No rule applies.

### api/package.json

- SEC-005 OK: `@nestjs/authentication` is added as a runtime dependency, so passwords are hashed with its `PasswordHasher` (package.json:29).
- CASE-030 OK: `db:seed` is a separate command and does not take the names `case:check` or `case:load` (package.json:26).

### api/prisma.config.ts

No rule applies: the only changed line declares the seed command (prisma.config.ts:11).

### api/prisma/seed.spec.ts

- CASE-001 OK: tests check that `case.schema.json` and non-JSON files are excluded, that an empty or missing `cases/` loads no case, and that a file not named after its id is refused (seed.spec.ts:42, 87, 122, 142).
- SEC-005 OK: a test checks that the seeded accounts get a hash at the library's default cost, never the password itself (seed.spec.ts:104-118).

### api/prisma/seed.ts

- CASE-001 OK: only `cases/*.json` minus `case.schema.json` are read, from the repository-root `cases/` folder, and each file name must equal `<id>.json`; fixtures are never seeded (seed.ts:21, 40-48, 92-94).
- CASE-022 OK: images are looked up in `cases/images/`, passed as the images-folder parameter (seed.ts:88, 99).
- DATA-003 OK: seeded cases keep the file's own `id` as `Case.id` (seed.ts:99).
- SEC-005 OK: accounts are hashed with the default `PasswordHasher`, never a cheaper one (seed.ts:66, 76).
- 0.1 / SEC-004 OK: every setting (`NODE_ENV`, `DATABASE_URL`, `SEED_PASSWORD`) comes from `loadSeedConfig` in the config module, and the seed refuses to run in production before touching the database (seed.ts:61-63, 107).
- SEC-008 OK: logs contain only fixed emails, case ids and the `ConfigError` message, which names variables but never values (seed.ts:69, 79, 113).
- DATA-002 OK: roles are written in capitals (seed.ts:28-29).
- CASE-002 WARNING: the dev seed imports the test factories (`test/factories/case-file.js`, `case.js`) and writes `cases/` files with none of the checks of 2.4, so an invalid case file would be seeded without warning until B6 switches the seed to the loader (seed.ts:17-18, 99).

### api/src/config/config.spec.ts

- section 0 OK: tests check that `SEED_PASSWORD` is never trimmed, is counted in code points, and is refused when it is only spaces (config.spec.ts:213-246).
- SEC-004 OK: tests check that the seed only needs `DATABASE_URL` and that error messages never contain the value (config.spec.ts:202-211, 255-265).

### api/src/config/config.ts

- 0.1 OK: the seed's settings and the development default are defined in the config module, the only file that reads `process.env` (config.ts:201-248).
- section 0 OK: the password length uses `codePointLength` and the password is never trimmed (an empty value counts as unset, spaces only are refused) (config.ts:216-221, 232-235).
- API-020 OK: `SEED_PASSWORD` must be 8 to 128 characters, so the seeded accounts satisfy the sign-up rule (config.ts:218).
- SEC-004 OK: `ConfigError` lists variable names and fixed reasons, never values (config.ts:160-165, 236-242).

### api/test/factories/ai-call.spec.ts

- DATA-008 OK: a unit test checks the euro conversion with half-up rounding to 8 decimals (ai-call.spec.ts:5-11).

### api/test/factories/ai-call.ts

- DATA-008 OK: `costEur` is always computed from `costUsd` and `USD_TO_EUR_RATE` read from the config module, rounded half-up to 8 decimals; a given `costEur` is refused unless `unsafe` (ai-call.ts:42-47, 95-100, 121-123).
- DATA-021 OK: a call in the `FINISHED` phase is refused, and a finished game defaults to `RESOLUTION` (ai-call.ts:101-112).
- DATA-022 OK: `failureKind` is null if and only if `success`; `costEur` is null if and only if `costUsd`; usage is null by default for failed and simulated calls, and simulated calls with usage are refused (ai-call.ts:76-100, 113-120, 131-133).
- DATA-022 test OK: covered in factories.e2e-spec.ts:635-705.
- AI-063 OK: a simulated call must be a failure in an administrator's game (ai-call.ts:127-139).

### api/test/factories/case-file.ts

- CASE-001 OK: the test case and its images live in `api/test/fixtures/`, outside `cases/` (case-file.ts:50-56).
- DATA-002 OK: `Side` and `Outcome` are in capitals (case-file.ts:10-11).
- CASE-002 OK: the type is a declared stub that validates nothing; the Zod schema of `api/src/cases/case.schema.ts` belongs to B4/B6 (case-file.ts:3-6).

### api/test/factories/case.ts

- DATA-003 OK: file ids become `code`, `Case.id` is the given id or a unique test id matching the case-id pattern (case.ts:96-97, 127, 143, 174).
- DATA-024 OK: unknown `requires`, `requires_items`, `helped_by`, `gives` and ending `requires_items` references are refused before writing, and relations connect only rows created for this case (case.ts:53-82, 135-137, 156-169).
- DATA-024 test OK: factories.e2e-spec.ts:159-196 checks every relation links rows of the same case.
- CASE-003 / CASE-022 OK: image names are checked against the 2.3 pattern before any disk access, then looked for in the `imagesDir` parameter (case.ts:46-52).
- CASE-033 OK: the case and all its rows are written in one transaction (case.ts:103).
- 2.3 OK: every string is stored trimmed (case.ts:107-118, 128-130, 145-147, 177-178).
- section 0 WARNING: the case-id length is measured with `id.length` instead of `[...id].length` / `codePointLength`; this is harmless only because the ASCII pattern is checked first (case.ts:41).

### api/test/factories/db.ts

- 0.1 OK: test constants come from `loadConfig` (from the environment, or with defaults when there is none), never from hard-coded values (db.ts:48-67).
- DATA-006 / DATA-007 OK: `deleteTestRows` deletes only the test's own rows, users first so their games cascade, and never truncates shared tables (db.ts:94-102).

### api/test/factories/factories.e2e-spec.ts

- ENG-010 OK: a test checks the initial game state against the configured limits (factories.e2e-spec.ts:266-279).
- ENG-001 to ENG-007 OK: every game written is checked with `assertGameInvariants`, and every refusal path of the factory is tested (factories.e2e-spec.ts:281-525).
- DATA-005 OK: a test checks that a game owning an item of another case is rejected (factories.e2e-spec.ts:503-513).
- DATA-020, DATA-021, DATA-022, DATA-023, DATA-024 OK: each has a database test (factories.e2e-spec.ts:349, 578, 635-705, 108, 159).
- Test data OK: tests use unique data (`randomUUID`, unique emails and case ids) and delete only their own rows (factories.e2e-spec.ts:48-54, 227).

### api/test/factories/game.ts

- ENG-010 OK: defaults are `INVESTIGATION`, no done actions or items or conditions, `actionsLeft = actionLimit`, `resolutionTurnsLeft = RESOLUTION_TURN_LIMIT` from config, `unusableAnswers = 0` and no ending (game.ts:156-165, 199).
- DATA-004 OK: `done`, `items` and `conditions` are written as `GameAction`, `GameItem` and `Condition` rows; the other fields go to `Game` columns (game.ts:238-268).
- DATA-005 OK: actions, items and endings are only resolved within the game's own case, and foreign codes are refused even with `unsafe` (game.ts:93-96, 127-133, 200-208).
- ENG-001 / ENG-003 OK: unknown or repeated actions are refused, and actions are applied in order with `requires` and `requires_items` checked (game.ts:91-116).
- ENG-004 OK: conditions are trimmed, deduplicated case-sensitively, counted, and measured in code points against config limits (game.ts:137-153).
- ENG-005 / ENG-006 / ENG-007 OK: negative counters, a mismatch between ending or `finishedAt` and the phase, and an ending whose items are not owned are all refused (game.ts:166-230).
- DATA-020 OK: conditions get positions 1 to n (game.ts:262-267).

### api/test/factories/index.ts

No rule applies.

### api/test/factories/invariants.spec.ts

- ENG-001 to ENG-007 OK: each invariant has a passing case and at least one violating case, with limits from `defaultConstants()` (invariants.spec.ts:71-279).
- DATA-005 OK: foreign done actions, items, endings and triggered actions are each tested (invariants.spec.ts:89-96, 281-311).

### api/test/factories/invariants.ts

- ENG-001, ENG-003, ENG-004, ENG-005, ENG-006, ENG-007 OK: each is checked on the stored game, including the "only decreases" part of ENG-005 through `previous` (invariants.ts:107-235).
- DATA-005 OK: done actions, items, the ending and `Turn.actionId` must belong to the game's case (invariants.ts:116-122, 202-232).
- DATA-020 OK: conditions are read in ascending `position` (invariants.ts:261).
- ENG-001 to ENG-007 WARNING: this database checker duplicates `checkInvariants` of `api/src/engine/invariants.ts`, which is already in `main` and which this branch, cut before E2, does not include; the two rule sets can drift, so `checkGameInvariants` should map the snapshot to `GameState` and reuse the engine's checker (invariants.ts:107).

### api/test/factories/turn.ts

- ENG-055 OK: the turn number is the game's highest number plus 1, starting at 1, read in the same transaction (turn.ts:54, 123-127).
- DATA-021 OK: `FINISHED` turns and resolution turns with an action are refused (turn.ts:82-87).
- DATA-021 test OK: covered in factories.e2e-spec.ts:578-592.
- DATA-005 OK: the triggered action is looked up by `(caseId, code)` in the game's own case (turn.ts:103-110).
- ENG-021 / ENG-035 OK: text and narration are trimmed and measured in code points against config limits (turn.ts:65-79).

### api/test/factories/user.ts

- DATA-023 OK: a simulated failure for a non-`ADMINISTRATOR` is refused unless `unsafe` (user.ts:40-45).
- DATA-023 test OK: covered in factories.e2e-spec.ts:108-120.
- SEC-005 OK: users are hashed with the real `PasswordHasher`; the lower cost is limited to test data, and the seed and the application keep the default (user.ts:16).
- API-020 OK: emails are stored trimmed and lowercased (user.ts:48-50).

### api/test/fixtures/images/test-court.png

- CASE-001 / CASE-003 OK: a fixture image outside `cases/images/`, used only through the images-folder parameter of CASE-022.

### api/test/fixtures/images/test-office.png

- CASE-001 / CASE-003 OK: a fixture image outside `cases/images/`, used only through the images-folder parameter of CASE-022.

### api/test/fixtures/test-case.json

- CASE-001 OK: the test case lives in `api/test/fixtures/`, not in `cases/`, so CI's `case:check` and the deployment never see it (test-case.json:3).
- Section 0 / DATA-002 OK: texts are in English and enum values in capitals (test-case.json:5, 54, 61, 66).

### docs/SPEC.md

No rule applies.

### Repository checks

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
