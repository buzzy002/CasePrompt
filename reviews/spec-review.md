Branch feat/b6-case-load compared as `origin/main...HEAD`: 18 files reviewed (reviews/ left out). No uncommitted changes.

### api/README.md

- No rule applies.

### api/package.json

- CASE-030 OK: the new `case:load` script runs `scripts/case-load.ts`, and the `tsx` and `prisma` entries are untouched (package.json:29).
- OPS-038 OK: both `scripts/review.mjs` and `.github/workflows/spec-review.yml` exist at HEAD.

### api/prisma/seed.spec.ts

- Section 0 OK: the tests are in English, named after rule IDs and use `vi.fn()`; they are unit tests on a fake client, and the database behaviour of the seed is tested in test/case-load.e2e-spec.ts (seed.spec.ts:1-3).

### api/prisma/seed.ts

- CASE-001 OK: the seed loads only `listCaseFiles(CASES_DIR)`, never a fixture (seed.ts:80).
- CASE-022 OK: images always come from `imagesDirOf(casesDir)`, so it is cases/images/ outside tests (seed.ts:86).
- CASE-034 OK: a `CaseHasGamesError` is turned into `SeedCaseRefusedError`, which lists the refused changes and suggests `npm run case:load -- "<path>" --reset-games` (seed.ts:36-46, 95-98).
- CASE-036 OK: the seed never passes `resetGames` and refuses to run in production (seed.ts:59-61, 93).
- 0.1 OK: `isProduction` and `seedPassword` come from `loadSeedConfig` in the config module (seed.ts:106).

### api/scripts/case-load.ts

- CASE-030 OK: parses `<file...>` or `--all`, prints usage and exits 1 on bad arguments (case-load.ts:14-18).
- CASE-031 OK: any error or refusal sets `process.exitCode = 1` (case-load.ts:26-29).
- 0.1 / SEC-004 OK: `DATABASE_URL` and `NODE_ENV` are read through `loadDatabaseConfig` in the config module (case-load.ts:22).

### api/src/cases/case-files.ts

- CASE-001 OK: `readCaseFile` still checks that the file name equals the id and returns the parsed JSON only with its errors (case-files.ts:48-79).
- CASE-022 OK: `imagesDirOf` derives `<casesDir>/images`, used by both case:check and case:load (case-files.ts:21-23, 127).

### api/src/cases/case-load.spec.ts

- CASE-036 OK: a test checks that `--reset-games` in production is refused before the database is used (case-load.spec.ts:65-70).
- CASE-031 OK: a test checks that every error of every invalid file is printed and nothing is loaded (case-load.spec.ts:72-81).

### api/src/cases/case-load.ts

- CASE-030 OK: `runCaseLoad` validates every file first, then imports them; files and `--all` cannot be combined (case-load.ts:29-43, 81-94).
- CASE-031 OK: every validation error and every CASE-034 refusal is reported with its file path and the exit code is 1 (case-load.ts:85-113).
- CASE-033 OK: every file is imported through `loadCases` in one transaction, so a refusal changes nothing (case-load.ts:98-102).
- CASE-036 OK: `--reset-games` is refused when `isProduction`, before anything else (case-load.ts:69-72).
- CASE-037 / OPS-036 OK: `--all` retires the cases that have no file, inside the same transaction, and a missing folder is an error instead of retiring everything (case-load.ts:74-77, 101).
- CASE-022 OK: images always come from `imagesDirOf(casesDir)`, whatever file path is given (case-load.ts:80).

### api/src/cases/case.loader.ts

- CASE-033 OK: `loadCase` and `loadCases` each write inside one `prisma.$transaction`, and any refusal throws so the transaction rolls back (case.loader.ts:68, 106-133).
- CASE-034 OK: when games exist, `forbiddenChanges` refuses a removed or renamed action, item or ending, a lower `action_limit`, and any change of `side`, `evidence`, `outcome`, `requires`, `requires_items`, `helped_by` or `gives`, listing every refused change with its path; texts, additions and a higher limit pass (case.loader.ts:242-314).
- CASE-034 OK: the case row is locked `FOR UPDATE` before the games are counted, so a game being created cannot slip in between the check and the write (case.loader.ts:153, 160-169).
- CASE-035 / DATA-003 OK: `Case.id` is the file's id, and actions, items and endings are matched and written by `code`, with Prisma UUIDs as primary keys (case.loader.ts:216-223, 350, 382).
- CASE-036 OK: `resetGames` deletes the case's games (turns, conditions and join rows cascade) before the check (case.loader.ts:156-158).
- CASE-037 OK: every load sets `active: true`, and `retireMissingCases` sets `active: false` on the active cases that have no file (case.loader.ts:181-191, 335).
- DATA-007 OK: rows are deleted only when the case has no games, otherwise they are updated in place, and the Restrict foreign keys stay the database's guarantee (case.loader.ts:357-367).
- DATA-024 OK: every relation is connected through `caseId_code` with the case's own id, so it can only link rows of the same case (case.loader.ts:371-372).
- 2.3 OK: strings come trimmed from `caseSchema.parse` after `validateCase` (case.loader.ts:137-143).

### api/src/cases/cases.repository.ts

- CASE-037 OK: `lockActive` takes `FOR SHARE` on the case row, waits for an import or retirement in progress, then reads the case with `active: true` again (cases.repository.ts:50-58).
- API-004 / ENG-061 OK: it returns a `CaseView` through `toCaseView` and `CASE_VIEW_SELECT`, never the Prisma row (cases.repository.ts:8-17, 43).

### api/src/config/config.spec.ts

- CASE-036 OK: a test checks that `loadDatabaseConfig` reports `isProduction` when `NODE_ENV=production` (config.spec.ts:277-285).

### api/src/config/config.ts

- 0.1 / SEC-004 OK: `NODE_ENV` is read in the config module and exposed as `isProduction`, and `DATABASE_URL` is still required (config.ts:259-284).

### api/src/games/games.service.ts

- API-022 / CASE-037 OK: the start first checks that the case exists and is active (404), then checks the quota, and inside the transaction checks the case again, locked, before creating anything (games.service.ts:29-38).
- OPS-003 OK: the case check and the game creation run inside `withQuota`, which locks the user's row `FOR UPDATE` before counting; the case lock comes after it, and the loader never locks users, so the two cannot deadlock (games.service.ts:32-56).
- ENG-010 OK: the game is created with the start values, `actionsLeft` from the locked case's `actionLimit` and `RESOLUTION_TURN_LIMIT` from config (games.service.ts:42-54).
- API-004 OK: the response is built by `views.load`, which maps to `GameView` (games.service.ts:55).

### api/test/case-load.e2e-spec.ts

- CASE-033 OK: real-database tests check that a failure in the middle of a create, or of an update with `--reset-games`, leaves nothing changed (case-load.e2e-spec.ts:210-232).
- CASE-034 OK: an unchanged reload writes nothing; each forbidden change is refused when a game exists and allowed without games; every refusal is listed at once; allowed changes pass with games; a game being created during the import is seen by the check (case-load.e2e-spec.ts:187-196, 333-444).
- CASE-036 OK: tests check that `--reset-games` deletes the case's games and turns, and that it is refused in production (case-load.e2e-spec.ts:559-588).
- CASE-037 / OPS-036 OK: tests check that `--all` retires a case without a file and makes it active again, and that one refusal changes nothing at all (case-load.e2e-spec.ts:498-549).
- DATA-024 OK: a test checks that every relation links only rows of the same case, after a create and after an update, next to a case with the same codes (case-load.e2e-spec.ts:130-174).
- DATA-007 OK: a test checks that the database refuses, with P2003, to delete an action a game has done (case-load.e2e-spec.ts:446-453).
- CASE-030 / DATA-003 OK: a test checks that `loadCase` and `createCase` write the same codes, texts and relations, UUIDs left out (case-load.e2e-spec.ts:117-128).
- Seed (plan update) OK: tests check that the seed loads only case files of the folder, is idempotent, and fails with the `case:load --reset-games` hint when a case has games (case-load.e2e-spec.ts:601-633).
- Database tests OK: each test uses `randomUUID()` ids in an isolated schema, so shared tables are never retired or truncated (case-load.e2e-spec.ts:29-42).

### api/test/factories/case.ts

- No rule applies: only comments changed (case.ts:1-4, 27, 89-90).

### api/test/factories/index.ts

- No rule applies: it only re-exports `isolated-db.js` (index.ts:11).

### api/test/factories/isolated-db.ts

- Database tests OK: it creates a uniquely named schema per test file and drops it at the end, never touching the shared tables (isolated-db.ts:20-67).

### api/test/games.e2e-spec.ts

- CASE-037 OK: a new test checks that a start racing an uncommitted retirement waits for it, then gives 404 and creates nothing (games.e2e-spec.ts:430-446).
- OPS-003 WARNING: the two-parallel-starts test runs against the real database and checks that exactly one game is created, but it only checks the 429 status, not that the body `code` is `QUOTA_EXHAUSTED` (games.e2e-spec.ts:504-506).

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
