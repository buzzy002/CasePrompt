Branch feat/e8-resolution-turn compared as `origin/main...HEAD`. 6 files reviewed. (The uncommitted change to `.gitignore` is not part of the review.)

No blockers and no missing tests: the verdict is PASS, with one warning.

### api/src/games/games.controller.ts

- API-023 OK: `POST :gameId/resolution/turns` exists as section 5.4 says, and returns 200 `TurnResult` (games.controller.ts:85-95).
- ENG-000 OK: the body goes through `TurnBodyPipe`, which takes `{ text }` only, and the e2e test checks that `ending` or `items` in the body gives 400 (games.controller.ts:92).
- ENG-021 OK: length and the empty-once-cleaned text are checked in the shape step, before ownership, and tested (games.controller.ts:92).
- API-005 OK: a malformed game id goes through `GameIdPipe`, which gives 404 (games.controller.ts:91).
- API-007 / ENG-070 OK: the order is authentication, `@Can.Anyone()`, the `turns` rate limit, the pipes, then the service checks, the same as the investigation route (games.controller.ts:85-87).
- API-012 OK: the route counts in the `turns` group shared with the other turn route and early resolution, and a test covers it (games.controller.ts:86).
- SEC-007 OK: the route declares `@Can.Anyone()` (games.controller.ts:85).
- API-004 OK: the handler returns the `TurnResult` built by the explicit mapper, never a Prisma object (games.controller.ts:94).

### api/src/games/games.module.ts

- No rule applies: it only registers `TurnCommitService` and `ResolutionTurnService` with the module (games.module.ts:29-31).

### api/src/games/investigation-turn.service.ts

- ENG-050 OK: the action row is looked up by `caseId_code`, written to `GameAction`, and only newly gained items go to `GameItem` and `itemsGained`, now inside the shared transaction (investigation-turn.service.ts:111-134).
- ENG-051 OK: the removed condition is deleted before the new one is added (investigation-turn.service.ts:137-154).
- DATA-020 OK: a new condition gets the highest position plus 1 (investigation-turn.service.ts:143-151).
- ENG-052 / ENG-054 OK: `actionsLeft` and `phase` come from `applyInvestigation` and are written by the first, lock-conditioned update of the transaction (investigation-turn.service.ts:105-108).
- ENG-053 / ENG-055 OK: the Turn with phase `INVESTIGATION`, the text as typed and the action id is stored by `TurnCommitService`, numbered across both phases (investigation-turn.service.ts:98-104, 155).
- ENG-044 OK: the refactor keeps the steps in the same order as before: lock-conditioned Game update, then effects, then the Turn, with a failure mapped to 500 `INTERNAL_ERROR` (investigation-turn.service.ts:98).
- DATA-005 OK: actions and items are looked up only within the game's own `caseId` (investigation-turn.service.ts:113-124).
- ENG-060 / ENG-061 OK: the response is built by `toTurnResult`, field by field (investigation-turn.service.ts:159-174).

### api/src/games/resolution-turn.service.ts

- ENG-070 OK: the turn runs through `TurnGuardService.withTurnLock` with `RESOLUTION`, so it gets the ownership, lock, finished, phase and blocked checks of 1.3 in the same order (resolution-turn.service.ts:36-45).
- ENG-071 OK: the reachable endings come from `reachableEndings`, whose `requires_items` ⊆ `items`, sorted by id (resolution-turn.service.ts:56-58).
- ENG-072 OK: `isFinalTurn` is true when `resolutionTurnsLeft = 1`, and the prompt gets `is_final_turn` from the same state (resolution-turn.service.ts:59, 72).
- AI-030 / AI-031 OK: the prompt history is resolution turns only, last `HISTORY_WINDOW` (resolution-turn.service.ts:61-66), and `renderResolution` fills only the placeholders of AI-011 for `resolution.txt` (resolution-turn.service.ts:72).
- AI-012 / AI-014 OK: the user message is cleaned and wrapped by `buildUserMessage`, and the Turn keeps the text as typed (resolution-turn.service.ts:74).
- AI-041 / AI-043 OK: `allowedIds` is the reachable ids of this turn, and `nullAllowed` is false on a final turn (resolution-turn.service.ts:75-77).
- ENG-073 OK: `validateResolutionAnswer` checks the schema, that `ending` is null or reachable, and the narration length (resolution-turn.service.ts:79-83).
- ENG-074 OK: an answer with `ending = null` on a final turn is rejected as unusable, and the code never picks an ending itself (resolution-turn.service.ts:81).
- ENG-075 / ENG-040 to ENG-043 OK: failures go through the shared `ModelCallService`, which changes nothing but `unusableAnswers` for a real unusable answer and gives `GAME_BLOCKED` at the cap; `resolutionTurnsLeft` is untouched (resolution-turn.service.ts:67).
- OPS-010 / OPS-012 OK: one call-log row is written by `ModelCallService` after validation and before the transaction; no row is written when a check fails before the call (resolution-turn.service.ts:67).
- ENG-076 OK: one transaction decrements `resolutionTurnsLeft`, sets `phase = FINISHED` and `finishedAt` when there is an ending, records `endingId`, and stores the Turn with a null action (resolution-turn.service.ts:101-121).
- DATA-005 OK: the ending row is looked up by `caseId_code` in the game's own case, and the e2e test with a second case that has the same ending codes covers it (resolution-turn.service.ts:109-116).
- DATA-021 OK: the Turn and the AiCall row have phase `RESOLUTION`, never `FINISHED`, and `actionId` is always null; tested (resolution-turn.service.ts:102, 118).
- ENG-077 / ENG-060 / ENG-061 OK: `TurnResult` carries `itemsGained: []`, and `ending` only when the game finished, mapped to `{ code, outcome, text }` (resolution-turn.service.ts:123-139).
- ENG-006 WARNING: inside the transaction, the first update writes `phase = FINISHED` and `finishedAt` while `endingId` is still null, and a second update sets `endingId`. This breaks no rule, because the state is consistent at commit, but a later CHECK constraint or an extra write between the two updates would expose the half-done state; looking up the ending first and writing everything in the claiming update would avoid it (resolution-turn.service.ts:103-117).
- ENG-001 to ENG-007 OK (tests): every e2e test calls `assertGameInvariants` after each simulated resolution turn, with `previous` where ENG-005 needs it (resolution-turn.e2e-spec.ts:276, 439).

### api/src/games/turn-commit.service.ts

- DATA-009 / ENG-023 OK: the first write is `updateMany` filtered on the turn's own `turnStartedAt`, and it releases the lock in the same transaction (turn-commit.service.ts:58-61).
- ENG-044 OK: a lock taken over, or a game deleted with its user, matches no row and the turn is discarded. Any transaction failure is logged by error name only and becomes 500 `INTERNAL_ERROR`, while the call-log row written earlier keeps `success = true`. Both cases are tested (turn-commit.service.ts:62-64, 85-91).
- ENG-053 / ENG-055 OK: the Turn number is the game's highest number plus 1, across both phases, inside the transaction, so failed attempts get no number (turn-commit.service.ts:69-83).
- DATA-021 OK: `TurnToStore.phase` is typed `TurnPhase`, which excludes `FINISHED` (turn-commit.service.ts:17-18).
- AI-051 / PRIV-001 OK: the server log gets the game id and the error name only, never its message (turn-commit.service.ts:87-89).
- API-010 / API-011 OK: the only error raised is `AppException('INTERNAL_ERROR')`, a listed code (turn-commit.service.ts:90).

### api/test/resolution-turn.e2e-spec.ts

- ENG-001 to ENG-007 OK: the invariant suite runs after every simulated turn against a real PostgreSQL, including the whole trial loop (resolution-turn.e2e-spec.ts:437-449).
- DATA-005 OK: the test with a second case sharing the same codes checks that the stored ending belongs to the game's own case (resolution-turn.e2e-spec.ts:481-501).
- DATA-021 OK: Turn phase and `actionId`, and AiCall phase, are checked on the turn that finishes the game (resolution-turn.e2e-spec.ts:315-317, 503-526).
- Test data OK: unique users and cases per test, only those rows deleted, Vitest `vi.spyOn`, tests named after rule IDs (resolution-turn.e2e-spec.ts:89-104).

### OPS-038

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
