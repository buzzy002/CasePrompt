Branch feat/e10-simulated-failure compared as `origin/main...HEAD`, 5 files reviewed.

The `.gitignore` change in the working tree is not committed and is not part of this review.

### api/src/ai/fake.provider.ts

- AI-061 OK: the fake provider still reports `model: "fake"`, zero tokens and zero cost, and the name now comes from the exported `FAKE_MODEL` constant (fake.provider.ts:18, fake.provider.ts:22).
- AI-060 OK: the change only names a constant, so the provider makes no network call and stays deterministic (fake.provider.ts:42-50).
- 0.1 OK: `"fake"` is the model name fixed by AI-061, not a configuration constant of section 0.1, so it may be written in code (fake.provider.ts:18).

### api/src/games/ai-call-log.service.ts

- AI-063 OK: the `simulated` flag now comes from the entry and is no longer always `false` (ai-call-log.service.ts:19, ai-call-log.service.ts:111).
- OPS-010 OK: each attempt still writes exactly one row, outside any turn transaction, and the method never throws (ai-call-log.service.ts:60-85).
- DATA-022 OK: when `costUsd` is null, `costsOf` gives null `costUsd` and null `costEur`, and `success` is derived from `failureKind === null` (ai-call-log.service.ts:31-33, ai-call-log.service.ts:108-109).
- OPS-021 OK: the flag written here is the one the cost figures filter on, with `NOT "simulated"` and `simulated: false` in main (admin-costs.service.ts:130, admin-costs.service.ts:159).
- AI-051 OK: if the row cannot be written, the server log line holds only the game id and the error name (ai-call-log.service.ts:116-120).

### api/src/games/model-call.service.ts

- AI-063 OK: the simulated failure is read for the turn's own user, and the turn guard has already checked that the game is theirs (ENG-020), so it never affects another player's game (model-call.service.ts:61, model-call.service.ts:109-117).
- AI-063 OK: while a simulated failure is on, the provider is not called and the turn fails at once, so a simulated timeout does not wait (model-call.service.ts:62-64).
- AI-063 OK: the log row stores `OPENROUTER_MODEL` (or `fake`) from the config module, the measured `durationMs`, null tokens and cost, and `simulated = true` (model-call.service.ts:130-137, model-call.service.ts:143-149).
- ENG-042 OK: the simulated path never calls `unusable()`, so `unusableAnswers` is not incremented, while real unusable answers still are (model-call.service.ts:124-140, model-call.service.ts:176-181).
- ENG-043 OK: a simulated unusable answer always gives `AI_UNUSABLE`, never `GAME_BLOCKED`, and a game that is already blocked is refused by the checks of 1.3 before this code runs (model-call.service.ts:139).
- ENG-040 OK: the simulated path throws before any turn transaction and writes nothing to the game (model-call.service.ts:63).
- ENG-041 OK: the simulated failure is recorded with `success = false` before the exception is thrown (model-call.service.ts:137).
- OPS-010 OK: each simulated attempt writes exactly one row, through the same log service and outside the turn transaction (model-call.service.ts:137).
- OPS-011 OK: `durationMs` is measured by the server with `performance.now()`, and the model name follows AI-063, which governs simulated calls (model-call.service.ts:60, model-call.service.ts:135).
- OPS-012 OK: the lookup runs inside `call()`, which the turn services reach only after `withTurnLock` has passed the checks of 1.3 (investigation-turn.service.ts:36-43, resolution-turn.service.ts:37-45).
- DATA-022 OK: a simulated row has a non-null `failureKind` and null tokens and costs (model-call.service.ts:130-137).
- DATA-023 OK: the lookup filters on `role: 'ADMINISTRATOR'`, so a value left on a player has no effect (model-call.service.ts:112-115).
- AI-051 OK: the simulated failure is logged with the game id, the kind and `status none` only (model-call.service.ts:138, model-call.service.ts:195-205).
- AI-004 OK: there is no retry on either path (model-call.service.ts:66-101).
- API-011 OK: `failureException` maps each of the four kinds to the code and HTTP status of 3.4 (504, 503, 503, 502), all of them listed in API-011 (model-call.service.ts:219-240).
- 0.1 OK: the model name is read from `this.config.ai.openRouterModel`, never hard-coded (model-call.service.ts:144).
- AI-001 WARNING: the engine's model-call service imports `FAKE_MODEL` from the concrete `fake.provider.ts`, which ties it to one implementation file; it breaks no rule because only a constant is imported (model-call.service.ts:10).

### api/src/games/model-call.service.spec.ts

- AI-063 OK: a unit test checks, for both provider settings, that the provider is not called and that the row is `simulated: true` with the configured model and null usage (model-call.service.spec.ts:161-198).
- ENG-042 OK: the same test checks that `updateMany` is not called on a simulated unusable answer (model-call.service.spec.ts:181).

### api/test/simulated-failure.e2e-spec.ts

- AI-063 OK: end-to-end tests cover the four kinds on both turn routes, other players and other administrators not affected, the switch staying on until turned off, and "Go to trial" not affected (simulated-failure.e2e-spec.ts:162-299).
- ENG-040 OK: the whole stored game, including `unusableAnswers`, is compared before and after, and `assertGameInvariants` runs after the turn (simulated-failure.e2e-spec.ts:185-186).
- ENG-042 OK: simulated unusable answers at the cap minus one leave `unusableAnswers` unchanged, and a following real unusable answer still blocks the game (simulated-failure.e2e-spec.ts:250-276).
- ENG-043 OK: an already blocked game gives `GAME_BLOCKED` with no row written (simulated-failure.e2e-spec.ts:301-322).
- DATA-022 OK: each simulated row is checked for null tokens, `costUsd` and `costEur`, a set `failureKind` and `success: false` against a real PostgreSQL (simulated-failure.e2e-spec.ts:190-203).
- DATA-023 OK: a simulated failure left on a player has no effect (simulated-failure.e2e-spec.ts:278-286).
- OPS-010 OK: exactly one row per simulated attempt is asserted (simulated-failure.e2e-spec.ts:189).
- OPS-012 OK: `WRONG_PHASE` and `GAME_BLOCKED` rejections leave no row (simulated-failure.e2e-spec.ts:301-322).
- AI-063 WARNING: the "returns at once" check only asserts `durationMs < AI_TIMEOUT_MS` (30 s by default), so it would not catch a simulated timeout that waits several seconds (simulated-failure.e2e-spec.ts:205-208).

### OPS-038

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
