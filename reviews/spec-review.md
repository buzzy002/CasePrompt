Branch feat/f7-investigation-turn-input compared as `origin/main...HEAD`, excluding `reviews/`: 5 files reviewed. The working tree is clean, so there are no uncommitted changes.

### frontend/src/components/game/EvidenceFile.vue

- ENG-090 OK: the items are still listed by `name` in the order received, the evidence mark is kept and no `meaning` is shown; the new "New" label only adds a marker (EvidenceFile.vue:35-48).
- API-052 OK: the item names and the "New" label are rendered with `{{ }}` and static text, with no `v-html` (EvidenceFile.vue:39, EvidenceFile.vue:41-47).
- 0.1 OK: no configuration value is hard-coded, and the label's colours are theme classes from `style.css` (`bg-kraft`, `text-noir`) (EvidenceFile.vue:44).
- Section 0 OK: the code, comment and UI text are in English (EvidenceFile.vue:9, EvidenceFile.vue:46).

### frontend/src/components/game/TurnInput.spec.ts

- API-050 OK: a turn with "fail" (the mock's `AI_UNAVAILABLE`) keeps `' fail '` in the textarea, and the test checks this (TurnInput.spec.ts:39-58).
- API-051 OK: the test checks that the full player message of 3.4 is shown, not the shorter mock `message` (TurnInput.spec.ts:46-50).
- API-057 OK: the tests cover an emoji counted as 1 after trimming, Send disabled at maxLength + 1 code points and enabled at maxLength, and the limit coming from the prop (TurnInput.spec.ts:76-104).
- Section 0 WARNING: the test "Ctrl+Enter sends the turn, Enter alone does not" cites no rule ID, unlike the other tests, because no rule covers the shortcut (TurnInput.spec.ts:125).

### frontend/src/components/game/TurnInput.vue

- Section 0 / API-057 OK: the counter is `[...text.value.trim()].length`, which counts code points after trimming, not `text.length`; there is no native `maxlength` (TurnInput.vue:30, TurnInput.vue:71).
- API-057 / 0.1 OK: the limit is the `maxLength` prop, documented as `GameView.playerTextMax`, and the component has no fixed number (TurnInput.vue:13, TurnInput.vue:103).
- ENG-021 OK: Send and Ctrl/Cmd+Enter are both blocked through `canSend` when the length is 0, above `maxLength`, or while a request is pending (TurnInput.vue:32-37, TurnInput.vue:91-92, TurnInput.vue:110).
- API-050 OK: the field is cleared only after a successful turn; on failure the text is left as typed, and the field is read-only while the request is pending so nothing typed then is lost (TurnInput.vue:46, TurnInput.vue:48-53, TurnInput.vue:86).
- API-051 / AI-052 OK: the shown error is `messageFor(errorCode)`, and the code comes from `errorCodeOf`, never from the API's `message` (TurnInput.vue:52, TurnInput.vue:64-66).
- API-052 / ENG-062 OK: the error, label, mirror text and counter are all rendered with `{{ }}`, with no `v-html` (TurnInput.vue:65, TurnInput.vue:80, TurnInput.vue:103).
- ENG-000 OK: the request carries only the game id and the trimmed text, through `api.investigationTurn` / `api.resolutionTurn` (TurnInput.vue:41-45).
- Section 0 OK: the code, comments and UI text are in English, and phases and codes use capital enum values through the shared types (TurnInput.vue:69, TurnInput.vue:107).

### frontend/src/views/GameView.spec.ts

- ENG-060 / ENG-090 / API-053 OK: the test checks that the turn joins the history with its "AI-generated" label, that the gained items join the evidence file ordered by id with a "New" label that goes away later, and that the counter is updated (GameView.spec.ts, test "ENG-060, ENG-090, API-053").
- ENG-054 OK: the test checks the trial notice and that the input is hidden when the result's phase becomes RESOLUTION (GameView.spec.ts, test "ENG-054").
- API-050 / API-051 / ENG-014 OK: the tests check that WRONG_PHASE reloads the game, keeps the text and shows the code's message (never the developer `message`), and that another error does not reload the game (GameView.spec.ts, tests "API-050, ENG-014" and "API-050: another error").
- 0.1 OK: the `playerTextMax: 500` in the fixture is test data passed as the GameView field, not a hard-coded limit in app code (GameView.spec.ts:37).

### frontend/src/views/GameView.vue

- API-057 / 0.1 OK: the input gets `:max-length="game.playerTextMax"` from the GameView, with no fixed limit (GameView.vue:267).
- ENG-060 OK: `applyTurn` appends `result.turn` to the history, adds `itemsGained`, and copies only `phase`, `actionsLeft` and `resolutionTurnsLeft` from `result.game` (GameView.vue:103-117).
- ENG-090 OK: items gained in the same turn are added after the existing ones and sorted by `code`; codes are ASCII (CASE-011), so string comparison matches code-point order (GameView.vue:110-112).
- API-050 OK: on WRONG_PHASE the game is read again in place (`onTurnError`), not through `load()`, and `keepInput` keeps the input mounted, so the typed text survives (GameView.vue:121-136, GameView.vue:49-53).
- API-051 OK: `onTurnError` shows no text of its own; the reload error only goes to `auth.handleApiError`, and the shown message stays the one TurnInput chose from the code (GameView.vue:132-135).
- API-052 / API-053 / PRIV-005 OK: the trial notice is static text with no `v-html`, and the history still goes through TurnHistory, which labels each narration "AI-generated" (GameView.vue:251-257, GameView.vue:241).
- ENG-013 / ENG-014 / ENG-043 OK: the investigation input is shown only when `phase === 'INVESTIGATION'` and the game is not `blocked` (or after WRONG_PHASE, see the warning below) (GameView.vue:49-53, GameView.vue:261-272).
- 0.1 OK: `NEW_ITEMS_MS` is a display timing and not a constant of section 0.1, so no configuration value is hard-coded (GameView.vue:39).
- ENG-014 WARNING: after WRONG_PHASE, `keepInput` keeps the input in `mode="investigation"` even when the reloaded game is in RESOLUTION or FINISHED, so each new Send gets WRONG_PHASE and triggers another reload; no rule is broken (the text is kept, API-050), but the player can be stuck with an input that can never succeed until F8 adds the resolution input (GameView.vue:49-53, GameView.vue:124, GameView.vue:268).

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
