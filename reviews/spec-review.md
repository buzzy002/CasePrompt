Uncommitted change: `.gitignore` is modified in the working tree. It is not part of this review.

Branch `feat/e6-investigation-turn` compared as `origin/main...HEAD`: 19 files reviewed (3 commits: 5d8c101, 90a56a7, dad3bfe; `reviews/` left out).

OPS-038 OK: `/home/lenovo/Bureau/CasePrompt/scripts/review.mjs` and `/home/lenovo/Bureau/CasePrompt/.github/workflows/spec-review.yml` both exist.

### api/src/ai/ai.errors.ts

- AI-002 OK: the four typed errors still carry the usage and the HTTP status, and the new optional `answerLength` changes no kind (ai.errors.ts:9-60).
- AI-051 OK: the messages stay fixed and only a number is added, so no provider text, prompt or answer can get into an error (ai.errors.ts:16-17).
- AI-003 OK: no constructor takes text, so the key cannot appear in an error.

### api/src/ai/ai.provider.ts

- AI-001 OK: the engine still depends only on the abstract `AiProvider` (ai.provider.ts:46-53).
- AI-002 / OPS-010 OK: `AiResult` gains `httpStatus` and `answerLength` for the call log and the server log, and no answer text (ai.provider.ts:33-39).

### api/src/ai/openrouter.provider.spec.ts

- AI-051 OK: a test checks that an unusable answer carries its code-point length and status, and that its text is not in the message (openrouter.provider.spec.ts:248-260).
- Section 0 OK: the expected lengths use `codePointLength`, not `.length` (openrouter.provider.spec.ts:244, 256).

### api/src/ai/openrouter.provider.ts

- AI-051 OK: only the code-point length of the content is kept and the content itself goes nowhere (openrouter.provider.ts:154-157).
- Section 0 OK: the length is counted with `codePointLength` (openrouter.provider.ts:155).
- AI-002 OK: an answer that is empty, cut short, refused, not JSON or the wrong shape throws `AiUnusableAnswerError` with its usage, status and length (openrouter.provider.ts:160-178).
- OPS-010 OK: a successful result returns the provider status for the call log (openrouter.provider.ts:179).
- AI-004 OK: still one attempt per call, with no retry.

### api/src/common/error-name.ts

- AI-051 / PRIV-001 OK: the server log gets only the error name and the Prisma code, never the message, which could quote a player's text (error-name.ts:6-12).

### api/src/games/ai-call-log.service.spec.ts

- DATA-008 / API-006 OK: tests check 8-decimal Decimals and half-up rounding of `costUsd` and `costEur` (ai-call-log.service.spec.ts:4-19).
- DATA-022 OK: a test checks that no reported cost gives both costs null, and that a zero cost is not null (ai-call-log.service.spec.ts:21-29).

### api/src/games/ai-call-log.service.ts

- OPS-010 OK: exactly one row per attempt, written outside the turn transaction; a failed write goes to the server log and never throws (ai-call-log.service.ts:58-83).
- OPS-010 / DATA-006 OK: on a foreign-key error (the user was deleted during the turn) the row is written again with `userId` and `gameId` null (ai-call-log.service.ts:66-78).
- OPS-011 OK: `model` and `durationMs` come from the provider's usage (ai-call-log.service.ts:100, 105).
- DATA-008 OK: `costUsd` and `costEur` are Decimals, and `costEur` is converted with `USD_TO_EUR_RATE` when the row is written (ai-call-log.service.ts:25-40, 91-94).
- DATA-021 OK: `phase` is the request's `AiPhase`, which can never be FINISHED (ai-call-log.service.ts:99).
- DATA-022 OK: `success` is `failureKind === null`, and both costs are null together (ai-call-log.service.ts:29-31, 106-107).
- 0.1 OK: `USD_TO_EUR_RATE` is read from `AppConfig` (ai-call-log.service.ts:93).
- AI-051 OK: the failure log holds the game id and the error name only (ai-call-log.service.ts:114-118).

### api/src/games/games.controller.ts

- API-001 / API-023 OK: `POST /api/games/:gameId/investigation/turns` answers 200 with a `TurnResult` (games.controller.ts:66-76).
- SEC-007 OK: the route declares `@Can.Anyone()` (games.controller.ts:66).
- API-012 OK: the route counts in the `turns` group, shared with "Go to trial" (games.controller.ts:67, 85).
- API-005 OK: a malformed game id goes through `GameIdPipe` and gets 404 (games.controller.ts:72).
- ENG-000 / API-003 OK: the body goes through `TurnBodyPipe` before the handler runs (games.controller.ts:73).
- API-004 OK: the handler returns the mapped `TurnResult` of the service, not a Prisma object (games.controller.ts:74-75).

### api/src/games/games.module.ts

- AI-001 OK: the games module imports `AiModule`, so the turn services get the abstract `AiProvider` chosen at startup (games.module.ts:17).

### api/src/games/investigation-turn.service.ts

- ENG-024 OK: the available set comes from the engine's `availableActions`, built on the state read with the lock held (investigation-turn.service.ts:65-67).
- ENG-025 / AI-020 OK: the prompt is built from the case, the state and the last `HISTORY_WINDOW` investigation turns through the renderer (investigation-turn.service.ts:68-78).
- ENG-026 / AI-041 / AI-042 OK: `allowedIds` is the available set, possibly empty, with `nullAllowed: true` (investigation-turn.service.ts:81-82).
- ENG-031 OK: validation uses the ids sent in this turn (investigation-turn.service.ts:86-90).
- AI-012 / ENG-021 OK: the user message is cleaned and wrapped, while the Turn keeps the text as typed and trimmed (investigation-turn.service.ts:80, 187).
- OPS-010 OK: the order is model answer and validation (ModelCallService), log row, then the turn transaction (investigation-turn.service.ts:51-52).
- ENG-050 OK: the action joins `done` and only the newly gained items are written (investigation-turn.service.ts:131-153).
- DATA-005 OK: the action and the items are looked up by the game's own `caseId` and `code`, never by code alone (investigation-turn.service.ts:133-135, 142-144).
- ENG-051 / DATA-020 OK: the removal comes first, then the new condition at the highest position plus 1, or 1 for the first (investigation-turn.service.ts:157-174).
- ENG-052 / ENG-054 / ENG-011 OK: `actionsLeft` and `phase` come from `applyInvestigation` and are written in the transaction (investigation-turn.service.ts:121-122).
- ENG-053 / ENG-055 / DATA-021 OK: the Turn stores game, number (max + 1), phase INVESTIGATION, player text, narration and action id (investigation-turn.service.ts:177-191).
- DATA-009 / ENG-044 OK: every write depends on `turnStartedAt = claimedAt`, the lock is cleared in the same transaction, and a lost lock or a deleted game discards the turn (investigation-turn.service.ts:118-128).
- ENG-044 / API-011 OK: a failed transaction gives 500 `INTERNAL_ERROR` with no internal message, and the call log row written before keeps `success = true` (investigation-turn.service.ts:194-200).
- AI-051 OK: the transaction failure is logged with the game id and error name only (investigation-turn.service.ts:196-198).
- ENG-060 / ENG-061 / API-004 OK: the response is built by `toTurnResult` from the narration, the action's `result`, the gained items and the counters (investigation-turn.service.ts:202-217).
- 0.1 OK: `HISTORY_WINDOW` and the validation limits come from `AppConfig` (investigation-turn.service.ts:63, 72, 89).

### api/src/games/mappers.spec.ts

- ENG-060 / ENG-061 OK: tests check the exact `TurnResult`, that no secret field (`description`, `meaning`, `unusableAnswers`) appears, and that `result` is null without an action (mappers.spec.ts:275-339).

### api/src/games/mappers.ts

- ENG-060 OK: `TurnResult` matches 5.3, with `result` kept apart from the narration and `aiGenerated` set (mappers.ts:204-235).
- ENG-061 / API-004 OK: the fields are copied one by one through `toTurnView`, `toItemView` and `toEndingView`, and `meaning` is dropped (mappers.ts:216-234).

### api/src/games/model-call.service.spec.ts

- AI-002 / 3.4 / ENG-042 / ENG-043 / OPS-010 / OPS-012 / AI-051 OK: unit tests cover the kind of each error, the status and code of each failure, which failures are counted, the cap, that a rule-breaking answer is logged after validation, that a bug writes no row, and the log line (model-call.service.spec.ts:63-158).

### api/src/games/model-call.service.ts

- AI-004 OK: one `provider.call` and no retry (model-call.service.ts:58).
- AI-002 OK: a valid JSON answer that breaks a rule of the turn is logged and handled as `UNUSABLE` (model-call.service.ts:82-89).
- OPS-010 / ENG-041 OK: one row per attempt, success or failure, written after the engine's validation (model-call.service.ts:63-69, 85).
- OPS-012 OK: an error that is not one of the four of AI-002 is rethrown with no row (model-call.service.ts:60-62).
- ENG-040 / ENG-042 OK: only an unusable answer increments `unusableAnswers`, and only while the turn holds its lock (model-call.service.ts:116-121).
- ENG-043 OK: the answer that reaches `MAX_UNUSABLE_ANSWERS_PER_GAME` gets 409 `GAME_BLOCKED` instead of `AI_UNUSABLE` (model-call.service.ts:122-134).
- 3.4 / AI-050 / API-011 OK: TIMEOUT gives 504 `AI_TIMEOUT`, CREDIT gives 503 `AI_CREDIT_EXHAUSTED`, any other failure gives 503 `AI_UNAVAILABLE`, all with fixed messages (model-call.service.ts:162-178).
- AI-051 / PRIV-001 OK: the server log holds the game id, failure kind, provider status and answer length only (model-call.service.ts:138-148).
- 0.1 OK: `MAX_UNUSABLE_ANSWERS_PER_GAME` comes from `AppConfig` (model-call.service.ts:124).
- AI-063 WARNING: the provider is called without checking the administrator's `simulatedFailure`, and the call log writes `simulated: false` every time (ai-call-log.service.ts:109), so an administrator whose `simulatedFailure` is set would still trigger a real OpenRouter call; the code comment defers this to step E10 (model-call.service.ts:58).
- ENG-043 WARNING: the code answers `GAME_BLOCKED` or `AI_UNUSABLE` without checking that the conditional increment matched a row, so a turn that lost its lock can report a cap that was never saved (model-call.service.ts:118-130).

### api/src/games/turn-body.pipe.spec.ts

- ENG-000 / ENG-021 / Section 0 / AI-012 OK: tests check that extra keys are refused, the trimmed text kept as typed, code-point limits, length measured before cleaning, and that a text empty once cleaned is refused (turn-body.pipe.spec.ts:20-95).

### api/src/games/turn-body.pipe.ts

- ENG-000 / API-003 OK: `z.strictObject({ text })` rejects every other key with 400 (turn-body.pipe.ts:21).
- ENG-021 / Section 0 OK: `text({ min: 1, max })` trims, then counts code points; a text empty once cleaned is refused (turn-body.pipe.ts:22-25).
- 0.1 OK: `PLAYER_TEXT_MAX` is read from `AppConfig` (turn-body.pipe.ts:39).
- API-010 OK: a failure goes through `validationException`, with `details` (turn-body.pipe.ts:45).

### api/src/games/turn-guard.service.spec.ts

- DATA-009 / AI-051 OK: a test checks that a failed release is logged by error name only, and that the turn gets the `claimedAt` it wrote (turn-guard.service.spec.ts:8-46).

### api/src/games/turn-guard.service.ts

- ENG-020 OK: an unknown game and another player's game give the same 404, before the lock (turn-guard.service.ts:60-66).
- ENG-023 / DATA-009 OK: one conditional database update claims the lock, with takeover after `AI_TIMEOUT_MS` + `TURN_LOCK_MARGIN_MS`, and `finally` releases only this turn's own claim (turn-guard.service.ts:70-111, 120-125).
- ENG-013 / ENG-014 / ENG-043 OK: the state is read with the lock held, then checked in the order GAME_FINISHED, WRONG_PHASE, GAME_BLOCKED (turn-guard.service.ts:95-101, 135-153).
- AI-051 OK: a failed release logs the error name only (turn-guard.service.ts:126-130).

### api/test/investigation-turn.e2e-spec.ts

- ENG-001 to ENG-007 OK: `assertGameInvariants` runs after every played turn whose game still exists, successful or failed, with `previous` for ENG-005 in the success tests (investigation-turn.e2e-spec.ts:278, 298, 327, 349, 361, 396, 424, 443, 462-466, 639, 697, 721, 737, 768, 814, 829, 959, 999-1000).
- DATA-005 OK: a second case with the same codes shows that the action, the items and `Turn.actionId` link to the game's own case, and the foreign id `knife` is refused (investigation-turn.e2e-spec.ts:364-397, 650-652).
- ENG-026 OK: with an empty available set the model gets `allowedIds: []`, an answer naming an action is refused, and a narration-only turn succeeds (investigation-turn.e2e-spec.ts:330-362).
- DATA-020 OK: removing a condition leaves a gap, and the new condition gets the highest position plus 1 (investigation-turn.e2e-spec.ts:399-425).
- DATA-021 OK: the stored Turn and the AiCall row have phase INVESTIGATION (investigation-turn.e2e-spec.ts:271-275, 520-523).
- DATA-022 OK: tests check that `failureKind` is null exactly when `success` is true, and that tokens and costs are null for no-answer failures and for answers without usage (investigation-turn.e2e-spec.ts:540-556, 618-638).
- ENG-023 OK: two simultaneous turns give one 200, one `TURN_IN_PROGRESS` and one stored Turn, against the real database (investigation-turn.e2e-spec.ts:938-960).
- OPS-010 / OPS-012 / ENG-040 to ENG-044 OK: the four failures, the eight broken answer rules, the cap, the failed transaction, the user deleted mid-turn, the lock taken over and a request that cannot be built are each covered against a real database (investigation-turn.e2e-spec.ts:559-831).
- Tests convention OK: each test creates its own data with unique ids and deletes only its own rows, with no truncation (investigation-turn.e2e-spec.ts:92-107).

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
