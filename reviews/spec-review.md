Branch feat/e6-investigation-turn compared as `origin/main...HEAD`: 19 files reviewed (`reviews/` left out). `git diff HEAD --stat` is empty, so there are no uncommitted tracked changes. The untracked PDF is not part of the review.

### api/src/ai/ai.errors.ts

- AI-002 OK: the four typed errors still carry the usage and the HTTP status for the call log; the only addition is an optional `answerLength` (ai.errors.ts:17).
- AI-051 OK: messages stay fixed and no constructor takes provider or model text; only a number (the length) is added (ai.errors.ts:9-22).

### api/src/ai/ai.provider.ts

- AI-001 OK: the engine still depends only on the abstract `AiProvider` (ai.provider.ts:46).
- AI-051 OK: `AiResult` gains only `httpStatus` and `answerLength`, never the raw answer (ai.provider.ts:33-39).

### api/src/ai/openrouter.provider.spec.ts

- AI-051 OK: the new test checks that an unusable answer carries its code-point length and status, and that its text is not in the error (openrouter.provider.spec.ts:248).
- Section 0 OK: the expected lengths use `codePointLength`, not `.length` (openrouter.provider.spec.ts:244, 257).

### api/src/ai/openrouter.provider.ts

- AI-051 OK: only the code-point length of `content` leaves the provider, never the content itself (openrouter.provider.ts:154-157).
- AI-002 OK: a refused, cut-short, non-JSON or wrong-shape answer is still thrown as `AiUnusableAnswerError` (openrouter.provider.ts:167, 177).
- OPS-010 OK: a successful answer returns the provider's HTTP status, so the call log can store it (openrouter.provider.ts:179).
- Section 0 OK: the length is counted with `codePointLength` (openrouter.provider.ts:155).

### api/src/common/error-name.ts

- AI-051 / PRIV-001 OK: the server log gets only the error's name and its Prisma code, never its message, which could quote a player's text (error-name.ts:7-12).

### api/src/games/ai-call-log.service.spec.ts

- DATA-008 / API-006 OK: tests check that `costUsd` and `costEur` are Decimals with 8 decimals, rounded half-up (ai-call-log.service.spec.ts:4, 10, 17).
- DATA-022 OK: tests check that no reported cost gives both costs null, and that a zero cost is not null (ai-call-log.service.spec.ts:21, 25).

### api/src/games/ai-call-log.service.ts

- OPS-010 OK: one `AiCall` row is written per attempt; a write failure goes to the server log and is swallowed, so the player's response is unchanged (ai-call-log.service.ts:58-83).
- OPS-010 / DATA-006 OK: on a P2003 foreign-key error, the row is written again with `userId` and `gameId` null if the user and game no longer exist (ai-call-log.service.ts:62-82).
- DATA-008 OK: `costUsd` is stored as reported and `costEur` is computed when the row is written, both as Decimal (ai-call-log.service.ts:25-40, 91-94).
- 0.1 OK: `USD_TO_EUR_RATE` is read from `config.constants` (ai-call-log.service.ts:93).
- DATA-021 OK: `phase` is typed `AiPhase`, so it can never be FINISHED (ai-call-log.service.ts:99).
- DATA-022 OK: `success` is derived from `failureKind === null`, and both costs are null together (ai-call-log.service.ts:106-107, 29-31).
- OPS-011 OK: `model` is the model the provider reported in the usage (ai-call-log.service.ts:100).
- AI-051 OK: the failure log holds only the game id and the error's name (ai-call-log.service.ts:115).
- AI-063 WARNING: `simulated` is hard-coded to false and `User.simulatedFailure` is not read, so an administrator whose column is set (for now only directly in the database, since E10 has no route yet) would still make real calls (ai-call-log.service.ts:109).

### api/src/games/games.controller.ts

- ENG-000 / API-003 OK: the body goes through `TurnBodyPipe` (strict `{ text }`) before the handler runs (games.controller.ts:73).
- API-005 OK: a malformed `:gameId` gives 404 through `GameIdPipe` (games.controller.ts:72).
- API-012 OK: the route counts in the `turns` group, shared with "Go to trial", and an e2e test covers this (games.controller.ts:67).
- SEC-007 OK: the route declares `@Can.Anyone()` (games.controller.ts:66).
- API-004 OK: the handler returns the mapped `TurnResult` of the service, never a Prisma object (games.controller.ts:74-75).
- API-007 / API-023 OK: the order is guards (authentication, rate limit), then pipes (shape), then the service (ownership, lock, state), as 1.3 requires (games.controller.ts:59-76).

### api/src/games/games.module.ts

- AI-001 OK: `AiModule` is imported and the turn services receive the abstract `AiProvider` token (games.module.ts:17).

### api/src/games/investigation-turn.service.ts

- ENG-024 / ENG-025 OK: only the codes of `availableActions` are sent as triggerable ids, and the prompt comes from `renderInvestigation` (investigation-turn.service.ts:65-67, 78).
- ENG-026 / AI-041 OK: an empty available set is sent as an empty list with `nullAllowed: true` (investigation-turn.service.ts:81-82).
- ENG-031 OK: validation is against the ids sent in this turn (investigation-turn.service.ts:87).
- AI-012 / ENG-021 OK: the prompt gets the cleaned, wrapped copy, and the Turn stores the text as typed and trimmed (investigation-turn.service.ts:80, 187).
- AI-020 / AI-014 OK: the history holds the last `HISTORY_WINDOW` investigation turns, wrapped by the renderer (investigation-turn.service.ts:68-73).
- 0.1 OK: `HISTORY_WINDOW` and the validation limits are read from `config.constants` (investigation-turn.service.ts:72, 89).
- ENG-040 OK: nothing is written before a validated answer exists; failures leave through `ModelCallService` before `commit` (investigation-turn.service.ts:51-53).
- ENG-050 / DATA-005 OK: the action and gained items are resolved by `(caseId, code)` of the game's own case, the action is added to `done`, and only the newly gained items are inserted (investigation-turn.service.ts:133-154).
- ENG-051 / DATA-020 OK: the removal runs first, then the new condition gets the highest remaining position + 1 (investigation-turn.service.ts:157-175).
- ENG-052 / ENG-054 OK: `actionsLeft` and `phase` come from `applyInvestigation`, so there is one decrement per turn and RESOLUTION at 0 (investigation-turn.service.ts:121-122).
- ENG-053 / ENG-055 / DATA-021 OK: the Turn is stored with phase INVESTIGATION, the next number across both phases, the text, the narration and the action id or null (investigation-turn.service.ts:177-191).
- DATA-009 / ENG-044 OK: every write depends on `turnStartedAt = claimedAt` and the lock is cleared in the same transaction. A discarded turn (lock taken over, or user deleted) or a failed transaction gives 500 INTERNAL_ERROR, and the call log row is already written with `success = true` (investigation-turn.service.ts:118-128, 194-200).
- AI-051 OK: a failed transaction is logged with the error's name only (investigation-turn.service.ts:196).
- ENG-060 / ENG-061 / API-004 OK: the response is built with `toTurnResult`, with `result` in its own field and items through `toItemView` (no `meaning`) (investigation-turn.service.ts:202-218).
- DATA-005 WARNING: no test plays a turn while another case with the same action and item codes exists, so nothing proves that the `(caseId, code)` lookups link the game's own rows rather than another case's (investigation-turn.service.ts:133-147).

### api/src/games/mappers.spec.ts

- ENG-060 / ENG-061 OK: tests check the exact `TurnResult` shape, that no secret field or `unusableAnswers` leaks, and that `result` is null without an action (mappers.spec.ts:296, 322, 330).

### api/src/games/mappers.ts

- API-004 / ENG-061 OK: `toTurnResult` maps field by field through `toTurnView`, `toItemView` and `toEndingView`, which only copy listed fields (mappers.ts:216-235).
- ENG-060 / 5.3 OK: the shape is `{ turn, itemsGained, game: { phase, actionsLeft, resolutionTurnsLeft }, ending }` (mappers.ts:204-209).

### api/src/games/model-call.service.spec.ts

- 3.4 / ENG-042 / ENG-043 / OPS-010 / OPS-012 / AI-051 OK: unit tests cover each failure's status and code, that only unusable answers are counted, the cap giving GAME_BLOCKED, the row written after validation, no row for a non-attempt, and the exact log line (model-call.service.spec.ts:64, 71, 93, 112, 124, 139, 146).

### api/src/games/model-call.service.ts

- AI-004 OK: exactly one provider call, with no retry (model-call.service.ts:58).
- AI-002 / OPS-010 OK: the engine validates first, then writes the log row, so a valid JSON answer that breaks a game rule is logged UNUSABLE (model-call.service.ts:83-90).
- ENG-041 OK: every typed provider failure writes a row with its failure kind and status (model-call.service.ts:63-69).
- ENG-042 OK: only an unusable answer increments `unusableAnswers`, and only while this turn holds its lock (model-call.service.ts:116-121).
- ENG-043 OK: the unusable answer that reaches `MAX_UNUSABLE_ANSWERS_PER_GAME` gets 409 GAME_BLOCKED instead of AI_UNUSABLE (model-call.service.ts:122-130).
- 0.1 OK: `MAX_UNUSABLE_ANSWERS_PER_GAME` is read from `config.constants` (model-call.service.ts:124).
- 3.4 / API-011 / AI-050 OK: timeout gives AI_TIMEOUT, credit gives AI_CREDIT_EXHAUSTED, every other status gives AI_UNAVAILABLE, all with fixed messages (model-call.service.ts:162-178).
- AI-051 / AI-052 OK: the log line holds only the game id, kind, status and answer length, and no provider text reaches the response (model-call.service.ts:144-148).
- OPS-012 OK: an error that is not an `AiError` is rethrown with no row (model-call.service.ts:60-62).
- DATA-022 OK: `kindOf` maps the four errors to the four `AiFailureKind` values (model-call.service.ts:152-159).

### api/src/games/turn-body.pipe.spec.ts

- ENG-000 / ENG-021 / section 0 OK: tests cover extra keys, missing or blank text, the code-point limit with emoji, length measured before cleaning, and text that is empty once cleaned (turn-body.pipe.spec.ts:21, 27, 40, 52, 68, 78).

### api/src/games/turn-body.pipe.ts

- ENG-000 / API-003 OK: `z.strictObject({ text })` rejects any other key with 400 VALIDATION_FAILED and details (turn-body.pipe.ts:21, 45).
- ENG-021 / section 0 OK: the text is trimmed, checked as 1 to `PLAYER_TEXT_MAX` code points with `text()`, measured before the AI-012 cleaning, and refused when empty once cleaned (turn-body.pipe.ts:22-25).
- 0.1 OK: `PLAYER_TEXT_MAX` is read from the config module (turn-body.pipe.ts:39).
- ENG-021 WARNING: `<player></player>` cleans to `>>` and is accepted, although ENG-021's parenthetical says a text holding nothing but `<player>` tags is refused; the code follows the literal "empty once cleaned", so the spec wording may need clarifying (turn-body.pipe.ts:22-25).

### api/src/games/turn-guard.service.spec.ts

- DATA-009 / AI-051 OK: a unit test checks that a failed lock release is logged by error name only and does not hide the turn's result (turn-guard.service.spec.ts:8).

### api/src/games/turn-guard.service.ts

- DATA-009 / ENG-023 OK: the lock is still claimed by one conditional update, released only if `turnStartedAt` still equals this turn's `claimedAt`, and `claimedAt` is passed to the turn so its writes can depend on it (turn-guard.service.ts:75-85, 102-108, 120-125).
- DATA-009 OK: a failed release is logged and swallowed, and the lock then counts as abandoned after `AI_TIMEOUT_MS + TURN_LOCK_MARGIN_MS` (turn-guard.service.ts:120-132).
- AI-051 OK: the release-failure log holds only the error's name (turn-guard.service.ts:128-130).

### api/test/investigation-turn.e2e-spec.ts

- ENG-001 to ENG-007 OK: the invariant suite (`assertGameInvariants`, with `previous` for ENG-005) runs against real PostgreSQL after the action, narration-only, condition, phase-change, numbering, failure and concurrency turns (investigation-turn.e2e-spec.ts:218, 301, 330, 358, 383, 520, 860).
- DATA-020 OK: a test checks removal then addition, with the new condition at the highest position + 1 (investigation-turn.e2e-spec.ts:330).
- DATA-021 OK: tests check the stored `Turn.phase` and `AiCall.phase` are INVESTIGATION (investigation-turn.e2e-spec.ts:271, 453).
- DATA-022 OK: tests check `success`/`failureKind` both ways and null tokens and costs when there is no answer or no usage (investigation-turn.e2e-spec.ts:469, 520).
- ENG-023 OK: two simultaneous turns on one game give one 200 and one TURN_IN_PROGRESS, with one Turn stored (investigation-turn.e2e-spec.ts:860).
- ENG-044 / OPS-010 / OPS-012 OK: e2e tests cover the failed transaction, the user deleted mid-turn, the lock taken over, and no row for refused requests (investigation-turn.e2e-spec.ts:666, 696, 722, 741, 840).
- ENG-001 to ENG-007 WARNING: several successful simulated turns are not followed by `assertGameInvariants`, so "after every simulated turn" is not fully met (investigation-turn.e2e-spec.ts:420, 445, 474, 800, 906-918).
- ENG-026 WARNING: the test named ENG-026 has a non-empty available set, so no test plays a turn with an empty available set (investigation-turn.e2e-spec.ts:301).

```json
{"blockers": 0, "missingTests": 0, "warnings": 5, "verdict": "PASS"}
```
