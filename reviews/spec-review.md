Branch feat/b6-case-load compared with `origin/main...HEAD`: 19 files reviewed (`reviews/` left out). The working tree has no uncommitted changes.

### api/README.md

No rule applies.

### api/package.json

- CASE-030 OK: adds the `case:load` script, which runs `scripts/case-load.ts` (package.json:29).

### api/prisma/seed.spec.ts

- Section 0 OK: English, and the tests are named after rule IDs or steps (seed.spec.ts:77).
- CASE-031 OK: checks that an invalid file is refused with every error and its path, before any transaction (seed.spec.ts:77-100).

### api/prisma/seed.ts

- CASE-001 OK: loads every `cases/*.json` through `listCaseFiles` and never loads a fixture (seed.ts:80); this is tested at case-load.e2e-spec.ts:601.
- CASE-022 OK: the images folder is always `cases/images/` through `imagesDirOf(casesDir)` (seed.ts:86).
- CASE-034 OK: a `CaseHasGamesError` becomes `SeedCaseRefusedError`, which suggests `case:load -- "<path>" --reset-games` (seed.ts:36-46, 95-98); this is tested against a real database at case-load.e2e-spec.ts:617.
- CASE-036 OK: the seed never deletes games itself; it only suggests the command (seed.ts:93).
- 0.1 OK: the configuration comes only from `loadSeedConfig` (seed.ts:106).

### api/scripts/case-load.ts

- CASE-030 OK: `case:load -- <file...>` or `--all` validates, then imports, through `runCaseLoad` (case-load.ts:14-26).
- CASE-036 OK: `isProduction` comes from the config module (`loadDatabaseConfig`), not from `process.env` read directly (case-load.ts:22).
- CASE-031 OK: bad arguments and every refusal exit with a non-zero code (case-load.ts:16-18, 26, 30).

### api/src/cases/case-files.ts

- CASE-001 OK: `readCaseFile` still checks that the file name equals the id, and now also returns the parsed JSON (case-files.ts:71-78).
- CASE-022 OK: `imagesDirOf` gives `cases/images/` for the commands; the folder stays a parameter (case-files.ts:21-23).

### api/src/cases/case-load.spec.ts

- CASE-036 OK: tests that `--reset-games` is refused in production before any database access (case-load.spec.ts:359-364).
- CASE-031 OK: tests that every error of every file is printed and nothing is loaded (case-load.spec.ts:366-375).

### api/src/cases/case-load.ts

- CASE-036 OK: `--reset-games` is refused with exit code 1 when `isProduction` is true, before anything else (case-load.ts:69-72).
- CASE-031 OK: every error of every file is printed with its file and path, and the command exits non-zero (case-load.ts:85-94).
- CASE-033 OK: all the files are imported through `loadCases` in one transaction, so a refusal changes nothing (case-load.ts:98-114).
- CASE-037 OK: `--all` sets `retireOthers` and refuses a missing `cases/` folder instead of retiring every case (case-load.ts:74-77, 101).
- OPS-036 OK: `--all` without `--reset-games` loads every case file, then retires the others, and any refusal exits non-zero with nothing changed (case-load.ts:98-114).

### api/src/cases/case.loader.ts

- CASE-033 OK: `loadCase` and `loadCases` each run in one `$transaction`, and validation happens before it starts (case.loader.ts:68, 106, 142).
- CASE-034 OK: when the case has games, `forbiddenChanges` lists every forbidden change, each with its path: a removed or renamed action, item or ending, a lower `action_limit`, `side`, `evidence`, `outcome`, `requires`, `requires_items`, `helped_by` and `gives` (case.loader.ts:160-168, 242-314).
- CASE-034 OK: the case row is locked `FOR UPDATE` before the games are counted, so a game being created cannot slip between the check and the write (case.loader.ts:153).
- CASE-035 OK: rows are matched by `code`, which is the file's id, and updated in place, so their UUIDs are kept (case.loader.ts:216-223, 371).
- CASE-036 OK: with `resetGames`, the case's games are deleted (turns cascade) before the check (case.loader.ts:156-158).
- CASE-037 OK: a loaded case is set to `active: true`, and `retireMissingCases` sets `active = false` on the active cases without a file, in the same transaction (case.loader.ts:185-191, 335).
- DATA-003 OK: `Case.id` is the file's id, the other rows get Prisma UUIDs, and the file ids are stored in `code` (case.loader.ts:350, 382, 399).
- DATA-007 OK: rows are deleted only when the case has no games, so the `Restrict` foreign keys are never hit (case.loader.ts:357-367); this is tested at case-load.e2e-spec.ts:446.
- DATA-024 OK: every relation is connected through `caseId_code` with the case's own id, so it only links rows of the same case (case.loader.ts:371-372); this is tested at case-load.e2e-spec.ts:130.
- 2.3 OK: rows are written from `caseSchema.parse`, so strings are stored trimmed and defaults are filled in (case.loader.ts:142); this is tested at case-load.e2e-spec.ts:176.

### api/src/cases/cases.repository.ts

- CASE-037 OK: `lockActive` takes `FOR SHARE` on the case row, then reads it again as active only, inside the start transaction (cases.repository.ts:50-58).
- API-004 OK: it returns a `CaseView` through `toCaseView`, never a Prisma row (cases.repository.ts:43).

### api/src/config/config.spec.ts

- CASE-036 OK: tests that `loadDatabaseConfig` reports `NODE_ENV=production` (config.spec.ts:277-285).

### api/src/config/config.ts

- 0.1 / SEC-004 OK: `NODE_ENV` is a deployment setting, and it is read only in the config module (config.ts:266, 282).

### api/src/games/games.service.ts

- API-022 OK: the active case is checked (404) before the quota transaction, and checked again under a lock inside it (games.service.ts:29-38).
- CASE-037 OK: a case retired at the same moment cannot be started, because the start waits on the case row lock and reads the case again (games.service.ts:35-38).
- OPS-003 OK: the game is still created inside `withQuota`, which first locks the user's row `FOR UPDATE` before counting (games.service.ts:32); the test sends two real parallel starts and checks the 429 `QUOTA_EXHAUSTED` code (games.e2e-spec.ts:495-512).
- ENG-010 OK: the start values are unchanged, and `RESOLUTION_TURN_LIMIT` comes from the config module (games.service.ts:42-53).
- API-004 / API-011 OK: the response is mapped through `views.load`, and errors use `caseNotFound` (NOT_FOUND) (games.service.ts:37, 55).
- API-022 WARNING: the quota is counted inside the transaction before the locked second check of the case, so a case retired during the request, for a user whose quota is used up, gives 429 instead of 404 (games.service.ts:32-38).

### api/test/case-load.e2e-spec.ts

- CASE-030 / DATA-003 OK: compares the rows written by `loadCase` and by `createCase` (codes, texts and relations, without UUIDs) (case-load.e2e-spec.ts:117).
- CASE-033 OK: tests that a failure in the middle of a new case, and in the middle of an update with `resetGames`, leaves nothing behind (case-load.e2e-spec.ts:210, 221).
- CASE-034 OK: tests that each forbidden change is refused when a game exists and allowed without games, and that an unchanged reload is a no-op (case-load.e2e-spec.ts:187, 333, 348).
- CASE-037 / OPS-036 OK: tests that `--all` retires a case without a file and makes it active again when the file is back (case-load.e2e-spec.ts:498).
- CASE-036 OK: tests that `--reset-games` is refused in production and deletes the games and turns otherwise (case-load.e2e-spec.ts:559, 583).
- DB tests OK: everything runs in an isolated schema with `randomUUID` ids, and shared tables are never truncated (case-load.e2e-spec.ts:29-36).
- CASE-034 WARNING: the test of a game created during the import would still pass if the case lock were removed, because a load that starts after the 300 ms commit also sees the game, so it does not prove the lock (case-load.e2e-spec.ts:432-444).

### api/test/factories/case.ts

No rule applies (only comments change).

### api/test/factories/index.ts

No rule applies.

### api/test/factories/isolated-db.ts

- DB tests OK: it creates a schema named from `randomUUID`, applies the migrations, and drops only that schema; shared tables are never touched (isolated-db.ts:20-31).

### api/test/games.e2e-spec.ts

- OPS-003 OK: two parallel starts on the last slot, against a real PostgreSQL; exactly one 201 and one 429 `QUOTA_EXHAUSTED`, and the game count is checked (games.e2e-spec.ts:495-512).
- CASE-037 WARNING: the retirement race test would also pass without `lockActive`, if the first `findActive` ran after the commit, so it does not prove the lock (games.e2e-spec.ts:430-446).

### api/test/turn-guard.e2e-spec.ts

- ENG-023 OK: the gate promise now exists before the turn takes the lock, which removes the flakiness, and the test still checks `TURN_IN_PROGRESS` and the release of the lock (turn-guard.e2e-spec.ts:348-366).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
