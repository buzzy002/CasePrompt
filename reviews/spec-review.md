Branch feat/e4-games-read compared as `origin/main...HEAD`, 17 files reviewed (no uncommitted changes).

### api/src/app.module.ts

- API-040 OK: registers ImagesModule, which serves `cases/images/` (app.module.ts:33).
- CASE-037 OK: registers CasesModule for the case routes of 5.4 (app.module.ts:29).

### api/src/cases/case-id.pipe.ts

- API-005 OK: a `:caseId` that does not match the case-id pattern of 2.3 gives 404 `NOT_FOUND`, not 400 (case-id.pipe.ts:17).
- API-010 / API-011 OK: throws `AppException('NOT_FOUND', …)`, so the filter sends the API-010 shape with an API-011 code (case-id.pipe.ts:7).
- Section 0 OK: message in English.

### api/src/cases/case-patterns.spec.ts

- API-005 OK: tests the case-id pattern and the 50-character limit, and checks that the pipe answers 404 `NOT_FOUND` for malformed ids (case-patterns.spec.ts:5, :59).
- API-041 OK: tests the image pattern against traversal and wrong-case names (case-patterns.spec.ts:30).

### api/src/cases/case-patterns.ts

- Section 0 OK: the case-id length is counted in code points with `codePointLength` (`[...text].length`), not `.length` (case-patterns.ts:12).
- API-005 / API-041 OK: the patterns match section 2.3 exactly, `^[a-z0-9]+(-[a-z0-9]+)*$` (1–50) and `^[a-z0-9-]+\.(png|jpg|webp)$` (case-patterns.ts:4, :8).

### api/src/cases/cases.controller.ts

- CASE-037 OK: `GET /api/cases` lists only active cases, and `GET /api/cases/:caseId` gives 404 for a retired or unknown case (cases.controller.ts:15, :26).
- API-005 OK: `CaseIdPipe` turns a malformed id into 404 before the handler runs (cases.controller.ts:24).
- SEC-007 / API-002 OK: both routes are declared `@Can.Anyone()`, so they need a signed-in user (cases.controller.ts:12, :22).
- API-012 OK: no rate limit, as the table says for every other route (cases.controller.ts:13).
- API-004 / ENG-061 / ENG-063 OK: returns only `CaseView`, built by the explicit `toCaseView` mapping (cases.controller.ts:14).

### api/src/cases/cases.module.ts

- No rule applies beyond module wiring; CasesRepository is exported for the start route (cases.module.ts:9).

### api/src/cases/cases.repository.ts

- ENG-061 / ENG-063 OK: selects only the eight `CaseView` columns, never `truth`, `aiGuidance`, `sceneDescription`, `sceneDetails` or `resolutionTone` (cases.repository.ts:7).
- API-004 OK: rows go through `toCaseView` before they are returned (cases.repository.ts:30, :42).
- CASE-037 OK: every query filters on `active: true` (cases.repository.ts:26, :39).

### api/src/games/games.controller.ts

- API-007 / API-012 OK: `POST /api/games` sits in the `games` group (10 per minute); the throttler guard runs after authentication and before the body pipe (games.controller.ts:27).
- API-003 OK: the body is validated by the strict Zod `startGameSchema` before the handler runs (games.controller.ts:31).
- API-022 / ENG-080 / ENG-082 OK: start and replay are the same route, and it answers 201 `GameView` (games.controller.ts:28).
- API-032 OK: `GET /api/games` returns the whole list, without pagination (games.controller.ts:39).
- API-005 / ENG-020 OK: `GET /api/games/:gameId` uses `GameIdPipe`, so a malformed id gives 404 (games.controller.ts:51).
- ENG-092 OK: the read routes depend only on GamesService, which makes no model call (games.controller.ts:53).
- SEC-007 OK: every new route declares `@Can.Anyone()` (games.controller.ts:26, :37, :47).

### api/src/games/games.module.ts

- No rule applies beyond module wiring: it imports CasesModule and QuotaModule and provides GamesService (games.module.ts:13).

### api/src/games/games.schemas.ts

- API-003 OK: `z.strictObject` rejects unknown fields such as `items` or `phase` (games.schemas.ts:9).
- ENG-000 OK: the start body carries only `caseId`, so no state can be sent with it (games.schemas.ts:10).

### api/src/games/games.service.ts

- API-022 OK: the active case is checked (404) before the quota (429), and both checks run before anything is created (games.service.ts:29, :33).
- ENG-083 / OPS-003 OK: the game is created inside `QuotaService.withQuota`, one transaction that locks the user's row with `SELECT … FOR UPDATE` before counting (games.service.ts:33).
- ENG-010 OK: a new game is `INVESTIGATION`, with `actionsLeft = actionLimit`, `resolutionTurnsLeft = RESOLUTION_TURN_LIMIT`, `unusableAnswers = 0`, `endingId` and `finishedAt` null, and no done, item or condition rows (games.service.ts:37).
- Section 0.1 OK: `RESOLUTION_TURN_LIMIT` is read from the config module (games.service.ts:43).
- API-032 OK: returns the caller's games newest first (`startedAt` desc, then `id`), without pagination (games.service.ts:58).
- ENG-020 / API-005 OK: an unknown game or another player's game gives the same 404 `NOT_FOUND` (games.service.ts:78).
- ENG-081 / CASE-037 OK: a game is readable in any phase, including a game of a retired case (games.service.ts:85).
- ENG-092 OK: no AI module dependency, so reading never calls the model (games.service.ts:14).
- API-004 OK: returns only mapped `GameView` and `GameSummary`, never a Prisma row (games.service.ts:50, :68, :85).

### api/src/games/mappers.spec.ts

- ENG-061 / ENG-063 OK: checks that `toCaseView` returns exactly the `CaseView` keys and none of the `SECRET-` values (mappers.spec.ts:202).
- API-004 / API-006 OK: checks the exact `GameSummary` shape, with UTC ISO dates (mappers.spec.ts:236).
- ENG-061 OK: checks that the ending's `aiHint`, `text` and id and the game's `unusableAnswers` and `userId` never reach the summary (mappers.spec.ts:250, :267).

### api/src/games/mappers.ts

- API-004 / section 5.3 OK: `toGameSummary` builds `{ id, caseId, caseTitle, phase, outcome, startedAt, finishedAt }` field by field (mappers.ts:190).
- ENG-061 OK: `outcome` is sent only for a reached ending; nothing else of the ending goes out (mappers.ts:197).
- API-006 OK: dates are UTC ISO strings (mappers.ts:198).

### api/src/images/images-dir.ts

- API-040 OK: the images folder is the injection token `IMAGES_DIR`, a parameter of the image module that only tests override; it is not an environment variable (images-dir.ts:9).
- CLAUDE.md ESM rule OK: the path uses `import.meta.dirname`, and it resolves to `cases/images` from both `src/images` and `dist/images` (rootDir `./src`) (images-dir.ts:12).

### api/src/images/images.controller.ts

- API-041 OK: the route is `@Public()` and has no rate limit (images.controller.ts:44).
- API-041 / API-005 OK: the name is checked against the image pattern before any database or disk access, so `../` never reaches the disk (images.controller.ts:48).
- API-041 OK: only names referenced as `sceneImage` or `resolutionImage` by a loaded case are served; any other name gives 404 (images.controller.ts:51).
- API-041 OK: a referenced name whose file is missing from the folder gives 404 (images.controller.ts:64).
- API-010 / API-011 OK: every refusal is an `AppException('NOT_FOUND')` (images.controller.ts:27).
- API-041 WARNING: if the file disappears between `stat` and `createReadStream`, the stream error would give a 500 or a broken response instead of 404; this is a narrow race and breaks no rule in practice (images.controller.ts:67).

### api/src/images/images.module.ts

- API-040 OK: outside tests the folder is always `CASES_IMAGES_DIR` (`cases/images/`) (images.module.ts:8).

### api/test/games.e2e-spec.ts

- CLAUDE.md test conventions OK: each test creates unique users and cases and deletes only its own rows; no shared table is truncated (games.e2e-spec.ts:122).
- CASE-037 OK: tests that a retired case is not listed, cannot be read or started (404), and that its existing games stay readable (games.e2e-spec.ts:270, :421, :653).
- API-005 / ENG-020 OK: tests that malformed, unknown and other players' ids give 404 `NOT_FOUND`, for both cases and games (games.e2e-spec.ts:286, :661).
- API-041 OK: tests serving a referenced image, traversal and malformed names, an unreferenced file, and a missing file (games.e2e-spec.ts:301-361).
- ENG-010 / ENG-080 / ENG-082 OK: tests the start values in the database and that a replay creates a second game, and runs the invariant check after the start (games.e2e-spec.ts:372, :409).
- API-022 / ENG-083 OK: tests that the case is checked before the quota, the 429 `QUOTA_EXHAUSTED` with no game created, and that administrators have no quota (games.e2e-spec.ts:446, :458, :470).
- OPS-003 OK: two parallel starts against real PostgreSQL on the last slot give exactly one 201 and one 429, and the game count is checked (games.e2e-spec.ts:477).
- API-012 OK: tests that rejected requests count towards the limit, the 429 `TOO_MANY_REQUESTS`, and that the read routes have no limit (games.e2e-spec.ts:695).
- ENG-081 / ENG-090 / ENG-091 / ENG-061 OK: tests the exact `GameView`, the evidence-file order, the history with `result`, the reached ending, and that no secret or condition appears (games.e2e-spec.ts:559).
- ENG-043 OK: tests that `blocked` becomes true at `MAX_UNUSABLE_ANSWERS_PER_GAME` and that the game stays readable (games.e2e-spec.ts:641).
- API-032 / API-004 OK: tests the whole `GameSummary` list, newest first, scoped to the caller (games.e2e-spec.ts:500).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
