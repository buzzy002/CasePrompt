Branch feat/b6-case-load compared as `origin/main...HEAD`: 15 files reviewed. The working tree is clean.

### api/README.md

- No rule applies.

### api/package.json

- CASE-030 OK: the `case:load` script runs `scripts/case-load.ts`, next to `case:check` (package.json:29).
- OPS-036 WARNING: `case:load` runs through `tsx`, which is a devDependency, so it only works at deployment if the production image keeps dev dependencies; the caller says this is step B7's job (package.json:29).

### api/prisma/seed.spec.ts

- CASE-001 / CASE-031 OK: an invalid case file makes the seed fail with a `CaseLoadError` that names the file and every error path, and the message does not suggest `--reset-games` (seed.spec.ts:77).

### api/prisma/seed.ts

- CASE-001 OK: the seed loads only `listCaseFiles(cases/)`, never test fixtures, and checks each file with `readCaseFile` (name equals id) before loading it (seed.ts:80, seed.ts:88).
- CASE-022 OK: images always come from `imagesDirOf(casesDir)`, which is `cases/images/` outside tests (seed.ts:86).
- CASE-034 OK: when the loader refuses because the case has games (`CaseHasGamesError`), the seed throws `SeedCaseRefusedError`, which suggests `npm run case:load -- "<path>" --reset-games`; the seed never deletes games itself (seed.ts:36, seed.ts:96).
- 0.1 OK: the production refusal reads `config.isProduction` from the config module (seed.ts:59).

### api/scripts/case-load.ts

- CASE-030 OK: the command parses its arguments, prints the usage and exits 1 on a bad command line, then runs `runCaseLoad` and sets the exit code from it (case-load.ts:14, case-load.ts:26).
- 0.1 / SEC-004 OK: `DATABASE_URL` and `NODE_ENV` are read through `loadDatabaseConfig` from the config module (case-load.ts:22).

### api/src/cases/case-files.ts

- CASE-001 OK: `readCaseFile` refuses a file whose name is not `<id>.json` and returns the parsed JSON with every error (case-files.ts:48, case-files.ts:72).
- CASE-022 OK: `imagesDirOf` makes the images folder a parameter, and `case:check` still passes `cases/images/` (case-files.ts:21, case-files.ts:127).

### api/src/cases/case-load.spec.ts

- CASE-036 OK: tests that `--reset-games` in production is refused before any database access (the database is a proxy that throws if used) (case-load.spec.ts:65).
- CASE-037 OK: tests that `--all` with no `cases/` folder is an error and retires nothing (case-load.spec.ts:83).

### api/src/cases/case-load.ts

- CASE-036 OK: `--reset-games` is refused with exit code 1 when `isProduction` is true, before any other work (case-load.ts:65).
- CASE-022 OK: whatever path the file has, its images are checked against `imagesDirOf(casesDir)` (case-load.ts:76).
- CASE-031 OK: every file is validated first, every error is printed as `<file>: <path>: <message>`, and nothing is loaded if any file is invalid (case-load.ts:84).
- CASE-037 / OPS-036 OK: `--all` retires the cases without a file only when every load succeeded, and a refusal exits 1 (case-load.ts:110, case-load.ts:116).
- OPS-036 WARNING: with `--all`, the cases loaded before and after a refused one stay committed even though the command exits 1, so a stopped deployment can leave new or updated cases in front of the previous version (only allowed changes, so this breaks no rule) (case-load.ts:93, case-load.ts:110).

### api/src/cases/case-load.spec.ts tests vs. api/src/cases/case.loader.ts

(The loader findings are in the next section.)

### api/src/cases/case.loader.ts

- CASE-030 / CASE-031 OK: `loadCase` runs `validateCase` first and throws a `CaseLoadError` that lists every error with its path, without writing anything (case.loader.ts:67).
- CASE-033 OK: locking, deleting games, the CASE-034 check and every write all happen in one `prisma.$transaction` (case.loader.ts:73).
- CASE-034 OK: the case row is locked with `FOR UPDATE`, so a game being created waits for the import; when the case has games, every forbidden change is collected and refused at once (case.loader.ts:77, case.loader.ts:87, case.loader.ts:91).
- CASE-034 OK: the refused changes are a removed or renamed action, item or ending id; a changed `side`, `evidence` or `outcome`; a lowered `action_limit`; and any changed `requires`, `requires_items`, `helped_by`, `gives` or ending `requires_items`. Lists are compared as sets. Texts, additions and a higher `action_limit` pass (case.loader.ts:169-240).
- CASE-035 / DATA-003 OK: `Case.id` is the file id; actions, items and endings are keyed by `code` through `caseId_code`, and existing rows are updated in place (case.loader.ts:298).
- CASE-036 OK: `resetGames` deletes the case's games inside the transaction, and their turns, conditions, done actions and items cascade (case.loader.ts:81).
- CASE-037 OK: every load writes `active: true`, so a case whose file is back becomes active again; `retireMissingCases` sets `active = false` on active cases without a file and leaves their games alone (case.loader.ts:262, case.loader.ts:112).
- DATA-007 OK: rows are deleted only when the case has no game (or after `--reset-games`), and a row still referenced by a game is protected by the Restrict foreign keys (case.loader.ts:289).
- DATA-024 OK: every relation is connected or set through `{ caseId, code }` with the case's own id, so it cannot reach another case's rows (case.loader.ts:298).

### api/src/config/config.spec.ts

- CASE-036 OK: tests that `loadDatabaseConfig` reports `isProduction` when `NODE_ENV=production` (config.spec.ts:277).

### api/src/config/config.ts

- 0.1 / SEC-004 OK: `NODE_ENV` is read only in the config module, and `NODE_ENV` is already listed in `api/.env.example` (config.ts:282).

### api/test/case-load.e2e-spec.ts

- CASE-030 / DATA-003 OK: `loadCase` and `createCase` of the same file produce the same rows, compared without UUIDs or dates (case-load.e2e-spec.ts:117).
- DATA-024 OK: a test checks that every relation links rows of the same case after a creation and after an update, while another case with the same codes exists (case-load.e2e-spec.ts:130).
- CASE-034 OK: reloading an unchanged file is a no-op, `updatedAt` included (case-load.e2e-spec.ts:187).
- CASE-033 OK: a failure in the middle of a creation, and in the middle of an update with `--reset-games`, leaves nothing new and changes nothing (case-load.e2e-spec.ts:210, case-load.e2e-spec.ts:221).
- CASE-034 OK: each of the 13 forbidden changes is refused when a game exists and allowed without games; allowed changes with games are tested too; so is a game created during the import (case-load.e2e-spec.ts:333, case-load.e2e-spec.ts:348, case-load.e2e-spec.ts:432).
- DATA-007 OK: a test checks that the database refuses to delete an action a game has done (P2003) (case-load.e2e-spec.ts:446).
- CASE-037 / OPS-036 OK: `--all` retires a case without a file, keeps its games and reactivates the case when the file comes back; a refusal retires nothing (case-load.e2e-spec.ts:498).
- CASE-036 OK: `--reset-games` deletes the case's games and turns, keeps the call log (SetNull), and is refused in production without deleting anything (case-load.e2e-spec.ts:534, case-load.e2e-spec.ts:558).
- CASE-001 / CASE-034 OK: the seed loads `cases/` files only, never fixtures, and is idempotent; it fails with the `--reset-games` suggestion when a case has games, and that command fixes it (case-load.e2e-spec.ts:576, case-load.e2e-spec.ts:592).

### api/test/factories/case.ts

- No rule applies (only comments and documentation changed).

### api/test/factories/index.ts

- No rule applies (it only re-exports the isolated database factory).

### api/test/factories/isolated-db.ts

- 0.1 OK: the environment is read through `currentEnvironment()` from the config module, and the tests run in a new schema of their own, never on shared tables (isolated-db.ts:22).

Other checks:
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.
- ENG-001 to ENG-007, DATA-005, OPS-003: no engine, turn or quota code is changed, so no new test is required.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
