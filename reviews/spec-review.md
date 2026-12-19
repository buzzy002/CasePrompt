Branch feat/e5-turn-guard compared as `origin/main...HEAD`: 13 files reviewed (`reviews/` left out). There are no uncommitted changes.

### api/src/app.module.ts

- Section 0 OK: the only addition is the `GamesModule` import, with an English comment and a `.js` ESM import (app.module.ts:9, app.module.ts:23-24).

### api/src/games/game-id.pipe.spec.ts

- API-005 OK: checks that malformed ids (including `../x` and an empty string) give 404 `NOT_FOUND` and never 400, and that a valid UUID is accepted (game-id.pipe.spec.ts:13-26).

### api/src/games/game-id.pipe.ts

- API-005 OK: a `:gameId` that is not a UUID throws 404 `NOT_FOUND` from the pipe, so it is never a 400 (game-id.pipe.ts:18-21).
- ENG-020 OK: `gameNotFound()` gives malformed, unknown and foreign ids the same 404 answer (game-id.pipe.ts:8-10).
- API-010 / API-011 OK: it uses `AppException` with the listed code `NOT_FOUND` and an English message (game-id.pipe.ts:9).

### api/src/games/game-state.repository.spec.ts

- ENG-003 OK: tests that done actions are ordered by `doneAt`, that actions done at the same instant come in an order that meets their `requires`, and that an action which could never be applied comes last (game-state.repository.spec.ts:8-46).

### api/src/games/game-state.repository.ts

- DATA-004 OK: `done` comes from the `GameAction` rows, `items` from the `GameItem` rows, `conditions` from the `Condition` rows, and the other fields from `Game` columns (game-state.repository.ts:158-174).
- DATA-020 OK: conditions are read in ascending `position` (game-state.repository.ts:155), and the e2e test checks the order (turn-guard.e2e-spec.ts:492-513).
- CASE-035 OK: every id returned is the case-file `code`, never a database UUID (game-state.repository.ts:15-16, 98-135).
- ENG-061 OK: the results hold secrets, but they are only passed to `fn` on the server and are never mapped into a response (game-state.repository.ts:61-66).
- AI-014 / AI-020 / AI-030 OK: `loadHistory` returns the last `limit` turns of one phase, oldest first, and `limit` is left to the caller, so `HISTORY_WINDOW` is not hard-coded (game-state.repository.ts:181-194).
- DATA-005 WARNING: `loadGameState` keeps only `code` for done actions, owned items and the ending and drops their `caseId`, so a row from another case with a matching code would be read as one of the game's own; the test factory's `toGameState` marks such rows (`caseId/code`) so the engine can catch them (game-state.repository.ts:151-153, 160-170).
- WARNING: `doneInOrder` duplicates the factory function of the same name in `api/test/factories/invariants.ts:70`, so the production reader and the invariant suite can drift apart (game-state.repository.ts:24).

### api/src/games/game-view.repository.ts

- API-004 OK: it selects only the fields `toGameView` needs and returns the mapped `GameView`, never the Prisma row (game-view.repository.ts:12-52).
- ENG-061 OK: no secret case field (`truth`, `aiGuidance`, `scene*` descriptions, `meaning`, action description, `aiHint`) is selected; only the action `result` is read for the history (game-view.repository.ts:22-49).
- ENG-092 OK: building the view reads only the database and never calls the model (game-view.repository.ts:6, 11-53).
- Section 0.1 OK: `PLAYER_TEXT_MAX` and `MAX_UNUSABLE_ANSWERS_PER_GAME` come from `AppConfig.constants` (game-view.repository.ts:9, 52).

### api/src/games/games.controller.ts

- API-024 / 5.4 OK: `POST /api/games/:gameId/resolution` takes no body and returns 200 `GameView` (games.controller.ts:23-31).
- SEC-007 OK: the route declares `@Can.Anyone()` (games.controller.ts:21).
- API-012 OK: the route is in the `turns` rate-limit group, shared with the two turn routes (20 per minute), and the e2e test covers it (games.controller.ts:22; turn-guard.e2e-spec.ts:370-395).
- API-007 / 1.3 OK: authentication and authorization run as global guards, then the rate-limit route guard, then the pipes (malformed id gives 404, unknown body field gives 400), then the service checks (games.controller.ts:21-28).
- API-003 / ENG-000 OK: the body is validated with `emptyBody` (`z.strictObject({}).optional()`), so an empty body or `{}` is accepted, any field is rejected with 400 `VALIDATION_FAILED`, and nothing from the body is read; both cases are tested (games.controller.ts:28; turn-guard.e2e-spec.ts:192-208).

### api/src/games/games.module.ts

- No rule applies beyond section 0, which it follows: it only wires the controller and providers (games.module.ts:9-19).

### api/src/games/mappers.spec.ts

- API-004 / ENG-061 OK: the test builds a stored game full of `SECRET` fields and checks the exact `GameView` and that none of them appears in it (mappers.spec.ts:95-147).
- ENG-090 / ENG-043 / API-057 / API-006 OK: tests cover the evidence-file order, the `blocked` flag at `MAX_UNUSABLE_ANSWERS_PER_GAME`, `playerTextMax` from config, and UTC ISO dates (mappers.spec.ts:149-192).

### api/src/games/mappers.ts

- API-004 OK: every shape of 5.3 (`CaseView`, `TurnView`, `ItemView`, `EndingView`, `GameView`) is built field by field, as an allowlist (mappers.ts:59-166).
- ENG-061 / section 2.3 OK: only visible fields are mapped; the ending appears only once reached and items only once owned; `unusableAnswers` is reduced to `blocked` (mappers.ts:104-105, 158, 162).
- ENG-090 OK: the evidence file is sorted by `gainedAt`, then by item id, and never includes `meaning` (mappers.ts:143-148, 159).
- ENG-091 OK: the history lists every stored turn ordered by `number`, each with `aiGenerated: true` and the action `result` or null (mappers.ts:88-96, 150, 160).
- ENG-081 / API-057 OK: `playerTextMax` is `PLAYER_TEXT_MAX`, and `blocked` follows ENG-043 using `>=` against the configured cap (mappers.ts:157-158).
- API-006 OK: `startedAt` and `finishedAt` are ISO 8601 UTC strings, and `finishedAt` is null while the game is unfinished (mappers.ts:163-164).

### api/src/games/resolution.service.ts

- ENG-015 OK: "Go to trial" runs through `withTurnLock` with expected phase `INVESTIGATION`, makes no model call, stores no Turn and leaves `actionsLeft` unchanged; the e2e test checks all of this (resolution.service.ts:21-35; turn-guard.e2e-spec.ts:143-190).
- ENG-011 OK: the only change is `phase = RESOLUTION`, inside one transaction that also reads the returned view (resolution.service.ts:27-34).
- OPS-012 OK: no model call is made, so no `AiCall` row is written (resolution.service.ts:21-35).
- ENG-001 to ENG-007 OK: the invariant suite exists in `main` (`api/src/engine/invariants.spec.ts`, `simulation.spec.ts`), and `assertGameInvariants` is also run after "Go to trial" (turn-guard.e2e-spec.ts:189).

### api/src/games/turn-guard.service.ts

- ENG-020 OK: ownership is checked first with `findFirst({ id, userId })` and gives the same 404 for an unknown game and another player's game; this is tested (turn-guard.service.ts:51-57; turn-guard.e2e-spec.ts:219-239, 289-294).
- ENG-023 / DATA-009 OK: the lock is `Game.turnStartedAt`, claimed by one conditional `updateMany` (null, or older than `AI_TIMEOUT_MS + TURN_LOCK_MARGIN_MS`), and a claim that changes no row gives 409 `TURN_IN_PROGRESS` (turn-guard.service.ts:61-82).
- DATA-009 OK: the lock is released in `finally` on every exit path after the claim (rejections at step 6, exceptions in `fn`, success); the release only clears this turn's own `claimedAt`, so a newer turn that took over keeps its lock; all of this is tested (turn-guard.service.ts:94-101; turn-guard.e2e-spec.ts:241-286, 411-467).
- 1.3 step 6 / ENG-013 / ENG-014 / ENG-043 OK: with the lock held, the state is read from the database and checked in the order `GAME_FINISHED`, then `WRONG_PHASE`, then `GAME_BLOCKED`, and `fn` gets that state; the order is tested (turn-guard.service.ts:84-93, 105-124; turn-guard.e2e-spec.ts:288-327, 423-453).
- Section 0.1 OK: `AI_TIMEOUT_MS`, `TURN_LOCK_MARGIN_MS` and `MAX_UNUSABLE_ANSWERS_PER_GAME` come from `config.constants` (turn-guard.service.ts:61, 115-118).
- API-010 / API-011 OK: only listed codes are thrown, through `AppException`, with English messages (turn-guard.service.ts:78-81, 107-122).

### api/test/turn-guard.e2e-spec.ts

- Test data rule (CLAUDE.md) OK: each test creates its own users and case and deletes only those rows; no shared table is truncated (turn-guard.e2e-spec.ts:79-87).
- ENG-023 OK: tests cover two simultaneous early resolutions (exactly one 200) and a request sent while a turn holds the lock, against the real database (turn-guard.e2e-spec.ts:329-368).

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
