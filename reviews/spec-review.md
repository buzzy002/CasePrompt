Branch feat/b2-test-infra compared as `origin/main...HEAD`, 25 files reviewed (all changes committed; `reviews/` left out).

### api/.env.example

- SEC-004 OK: `SEED_PASSWORD` is listed with a comment, an empty value and the development default named in the comment as "for local development only" (.env.example:38-43).
- 0.1 OK: the tunable constants are still listed empty, with their defaults only in comments (.env.example:45-80).

### api/README.md

No rule applies.

### api/package-lock.json

No rule applies.

### api/package.json

- SEC-005 OK: adds `@nestjs/authentication`, the library whose `PasswordHasher` the seed and the factories use (package.json:29).

### api/prisma.config.ts

- DATA-001 OK: only a `seed` command is added; `schema.prisma` does not change, so no migration is needed (prisma.config.ts:10-11).

### api/prisma/seed.spec.ts

- CASE-001 OK: tests check that `caseFiles` skips `case.schema.json`, non-JSON files and a missing folder, and that a file not named after its id is refused (seed.spec.ts:87-146).
- SEC-005 OK: a test checks that the seeded hashes use the library's default scrypt cost and do not contain the password (seed.spec.ts:104-118).

### api/prisma/seed.ts

- CASE-001 OK: it loads only `cases/*.json` except `case.schema.json` from the repository's `cases/`, never the fixtures, and refuses a file whose name is not `<id>.json` (seed.ts:21, 40-48, 92-94).
- CASE-022 OK: it passes `cases/images/` as the images folder (seed.ts:88, 99).
- DATA-003 OK: a seeded case keeps the file's `id` as `Case.id` (seed.ts:99).
- SEC-005 OK: passwords are hashed with `PasswordHasher` at the library's default cost (seed.ts:66, 76).
- SEC-008 OK: the log lines name only emails and case ids, and errors print only `message`, never the password (seed.ts:69, 79, 113).
- 0.1 / SEC-004 OK: settings come only from `loadSeedConfig` in the config module (seed.ts:107).

### api/src/config/config.spec.ts

- Section 0 OK: tests check that `SEED_PASSWORD` is counted in code points and never trimmed (config.spec.ts:213-236).
- SEC-004 OK: a test checks that the error message names the variable, never its value (config.spec.ts:244-253).

### api/src/config/config.ts

- 0.1 OK: the seed settings are parsed in the config module, the only file that reads `process.env` (config.ts:201-238, 244-246).
- Section 0 OK: the `SEED_PASSWORD` length is counted with `codePointLength`, and the value is returned as typed, not trimmed (config.ts:216-221, 236).
- SEC-004 OK: a `ConfigError` lists variable names and fixed reasons, never values (config.ts:160-165, 231).
- Section 0 WARNING: `withoutEmpty` checks `value.trim() !== ''`, so a `SEED_PASSWORD` made only of spaces (for example eight spaces, a valid untrimmed password under API-020) is treated as unset and silently replaced by `password123` (config.ts:153, 229).

### api/test/factories/ai-call.spec.ts

- DATA-008 / API-006 OK: a test checks that `costEur` is `costUsd × rate` rounded half-up to 8 decimals (ai-call.spec.ts:5-11).

### api/test/factories/ai-call.ts

- DATA-022 OK: it refuses rows where `failureKind` is not null exactly when `success` is false, where `costEur` and `costUsd` are not both null or both set, and simulated rows that carry usage (ai-call.ts:113-133).
- DATA-021 OK: it refuses a call in the `FINISHED` phase, and a finished game's calls default to `RESOLUTION` (ai-call.ts:101-112).
- DATA-008 OK: `costEur` is always computed from `costUsd` and `USD_TO_EUR_RATE` and can be given only with `unsafe` (ai-call.ts:42-47, 95-100, 121-123).
- 0.1 OK: `USD_TO_EUR_RATE` is read through `testConfig()`, which uses the config module (ai-call.ts:53).

### api/test/factories/case-file.ts

- CASE-001 OK: the test case and its images live in `api/test/fixtures/`, outside `cases/` (case-file.ts:50-56).

### api/test/factories/case.ts

- DATA-003 OK: actions, items and endings keep their file id in `code` and get Prisma UUIDs; `Case.id` is the given or suffixed file id (case.ts:91-92, 119-177).
- DATA-024 OK: every relation is checked against the file's own actions and items before anything is written, and connects only rows created in the same transaction (case.ts:48-77, 130-177).
- CASE-022 OK: the images folder is a parameter, the test images by default (case.ts:43-46, 93).
- CASE-003 WARNING: the image names are joined to `imagesDir` without checking the image pattern of 2.3, so the seed, which loads `cases/` with this factory, would accept and store a path such as `../x.png` until the loader exists (case.ts:43-44).

### api/test/factories/db.ts

- 0.1 OK: constants come from `loadConfig` (`testConfig`, `defaultConstants`), never hard-coded (db.ts:48-67).

### api/test/factories/factories.e2e-spec.ts

- ENG-010 OK: a test checks the starting state of a new game and runs `assertGameInvariants` on it (factories.e2e-spec.ts:251-264).
- ENG-001 to ENG-007 OK: every game the factories write is checked with `assertGameInvariants`, and the refusals are tested by rule ID (factories.e2e-spec.ts:266-461).
- DATA-005 OK: a test checks that an owned item of another case is rejected (factories.e2e-spec.ts:439-449).
- DATA-020 OK: a test checks that conditions are stored trimmed with positions 1 to n (factories.e2e-spec.ts:334-347).
- DATA-024 OK: a test checks that every relation links rows of the same case (factories.e2e-spec.ts:159-196).

### api/test/factories/game.ts

- ENG-010 OK: the defaults are `INVESTIGATION`, empty `done`, `items` and `conditions`, `actionsLeft = actionLimit`, `resolutionTurnsLeft = RESOLUTION_TURN_LIMIT`, `unusableAnswers = 0` and no ending (game.ts:150-154, 183).
- DATA-004 OK: `done` is written as `GameAction` rows, `items` as `GameItem` rows and `conditions` as `Condition` rows with positions; the other fields are columns of `Game` (game.ts:222-252).
- DATA-005 OK: action, item and ending codes are resolved only within the game's case and refused otherwise, even with `unsafe` (game.ts:85-91, 121-127, 184-192).
- ENG-003 / ENG-004 / ENG-006 / ENG-007 OK: these are enforced in the order of application, with code-point lengths and limits from the config module (game.ts:95-103, 130-147, 193-214).
- ENG-052 WARNING: `actionsLeft` defaults to `action_limit` whatever `done` holds, and only `actionsLeft > actionLimit` is refused, so a game with 4 done actions and `actionsLeft = 6` is accepted, which ENG-052 makes unreachable; this breaks the claim that the factory builds only reachable states (game.ts:2, 151, 160).
- ENG-076 WARNING: a `FINISHED` game defaults to `resolutionTurnsLeft = RESOLUTION_TURN_LIMIT` with no resolution Turn, but ENG-076 decrements the counter on the turn that finishes the game, so the default state is unreachable (game.ts:152-153).

### api/test/factories/index.ts

No rule applies.

### api/test/factories/invariants.spec.ts

- ENG-001 to ENG-007 OK: each invariant has a valid and a violating case named after its rule ID, including code-point lengths and the counters that only decrease (invariants.spec.ts:71-279).
- DATA-005 OK: a foreign item, ending and turn action are each reported (invariants.spec.ts:281-311).

### api/test/factories/invariants.ts

- ENG-001 OK: done actions must belong to the game's case, with no duplicates (invariants.ts:115-126).
- ENG-003 OK: `done` is replayed in `doneAt` order against `requires` and `requires_items` (invariants.ts:61-100).
- ENG-004 OK: no duplicates after trimming (case-sensitive), at most `CONDITION_MAX_COUNT`, each 1 to `CONDITION_MAX_LENGTH` code points (invariants.ts:148-164).
- ENG-005 OK: counters are never negative and never above the previous snapshot (invariants.ts:167-186).
- ENG-006 OK: `endingId` and `finishedAt` are set exactly when the game is `FINISHED` (invariants.ts:189-199).
- ENG-007 OK: the ending's `requiresItems` must be owned (invariants.ts:202-216).
- DATA-005 OK: items, the ending and `Turn.actionId` must belong to the game's case (invariants.ts:203-207, 219-232).
- DATA-020 OK: conditions are read in ascending `position` (invariants.ts:261).

### api/test/factories/turn.ts

- ENG-055 OK: `number` is the last number + 1, starting at 1, across both phases (turn.ts:123-127).
- ENG-053 / ENG-021 / ENG-035 OK: text and narration are stored trimmed and measured in code points against limits from the config module (turn.ts:35-45, 53, 65-79).
- DATA-021 OK: refuses `FINISHED` and an action on a resolution turn (turn.ts:82-87).
- DATA-005 OK: the triggered action is looked up by `(caseId, code)` in the game's case (turn.ts:103-110).

### api/test/factories/user.ts

- DATA-023 OK: refuses a `simulatedFailure` for a user who is not an `ADMINISTRATOR`, unless `unsafe` (user.ts:40-45).
- SEC-005 OK: uses the real `PasswordHasher` with the default algorithm, at a cheaper cost limited to tests and documented as such (user.ts:12-16, 51).

### api/test/fixtures/images/test-court.png

- CASE-022 OK: a fixture image outside `cases/images/`, whose name matches the image pattern of 2.3.

### api/test/fixtures/images/test-office.png

- CASE-022 OK: a fixture image outside `cases/images/`, whose name matches the image pattern of 2.3.

### api/test/fixtures/test-case.json

- CASE-001 OK: the test fixture lives in `api/test/fixtures/`, not in `cases/`, so `case:check` and deployment never see it.
- Section 0 / DATA-002 OK: all texts are in English and `side`, `outcome` use capital enum values (test-case.json:5, 54, 60, 66).

### docs/SPEC.md

No rule applies.

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist. No engine or loader exists yet in `main` or in this Pull Request, so the invariant suite (ENG-001 to ENG-007), DATA-005 and DATA-020 to DATA-024 get no MISSING TEST finding.

```json
{"blockers": 0, "missingTests": 0, "warnings": 4, "verdict": "PASS"}
```
