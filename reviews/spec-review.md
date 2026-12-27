Branch feat/f7-investigation-turn-input compared as `origin/main...HEAD`, 5 files reviewed. There are no uncommitted changes.

### frontend/src/components/game/EvidenceFile.vue

- ENG-090 OK: items are listed by `name` with their evidence mark, in the order received, and no `meaning` is shown or read (EvidenceFile.vue:35-40).
- API-052 OK: item names and the "New" label are rendered with `{{ }}`, and there is no `v-html` (EvidenceFile.vue:39, 41-47).
- Section 0 OK: the new `newCodes` prop matches `ItemView.code` and adds no field that 5.3 does not list (EvidenceFile.vue:8-12, 42).
- 0.1 OK: no configuration value is hard-coded, and colours come from theme classes (`bg-kraft`, `text-noir`) (EvidenceFile.vue:44).

### frontend/src/components/game/TurnInput.spec.ts

- API-050 OK: a failed "fail" turn keeps the typed text in the field and leaves Send enabled (TurnInput.spec.ts:39-58).
- API-051 OK: the shown text is the API-011 message for `AI_UNAVAILABLE`, not the mock's shorter `message` (TurnInput.spec.ts:46-50).
- API-057 OK: the counter counts a padded emoji as 1, Send is disabled at 0 and at `maxLength + 1` emoji and enabled at `maxLength`, and the limit follows the prop (TurnInput.spec.ts:75-104).
- ENG-021 OK: the 0-character and too-long cases are tested in code points after trimming (TurnInput.spec.ts:81-93).

### frontend/src/components/game/TurnInput.vue

- Section 0 / ENG-021 OK: the length is `[...text.value.trim()].length`, not `text.length`, and the native `maxlength` is left out on purpose because it counts UTF-16 units (TurnInput.vue:30, 70-71).
- API-057 OK: the counter shows "n / maxLength" from the `maxLength` prop, and Send is disabled when n is 0, above the limit or while a request is pending (TurnInput.vue:12-13, 31-34, 89-96).
- 0.1 OK: no limit is hard-coded in the component (TurnInput.vue:13).
- API-050 OK: the catch path does not touch `text`, and the field is cleared only after a successful turn (TurnInput.vue:46-53).
- API-051 OK: the alert shows `messageFor(errorCode)` from `errorMessages.ts`, never the error's `message` (TurnInput.vue:64-66).
- API-010 / API-011 OK: the code comes from `errorCodeOf`, which turns any non-ApiError into `INTERNAL_ERROR` (TurnInput.vue:52).
- API-052 / ENG-062 OK: every text is rendered with `{{ }}`, and there is no `v-html` (TurnInput.vue:65, 69, 89, 92).
- ENG-060 OK: it emits the `TurnResult` unchanged from `investigationTurn` / `resolutionTurn` and sends only the text, with no client state (TurnInput.vue:42-47).
- API-002 OK: `UNAUTHENTICATED` goes through `auth.handleApiError` (TurnInput.vue:51).

### frontend/src/views/GameView.spec.ts

- ENG-060 / API-053 OK: a successful turn joins the history with its AI-generated label, the counter moves to `result.game.actionsLeft`, and the gained items show "New" for a short time (GameView.spec.ts:232-269).
- ENG-090 OK: gained items go after the items already owned and are ordered by id among themselves (GameView.spec.ts:243-264).
- ENG-054 OK: the last action shows the trial notice and the trial counter (GameView.spec.ts:271-284).
- API-050 / API-051 OK: after `WRONG_PHASE` the game is reloaded, the text and the fixed message stay, and the developer `message` never appears (GameView.spec.ts:286-304).
- API-050 OK: any other error keeps the text and does not reload (GameView.spec.ts:306-317).

### frontend/src/views/GameView.vue

- ENG-060 OK: `applyTurn` adds `result.turn` to the history, adds `itemsGained` to the evidence file, and copies `phase`, `actionsLeft` and `resolutionTurnsLeft` from `result.game` (GameView.vue:103-117).
- ENG-090 OK: newly gained items are added after the owned ones and sorted by code within the turn, which matches "by moment gained, then by id" (GameView.vue:109-112).
- API-057 / 0.1 OK: the input gets `game.playerTextMax`, never a constant (GameView.vue:267).
- API-050 OK: on `WRONG_PHASE` the game is read again without calling `load()`, and `keepInput` keeps the input mounted, so the typed text survives (GameView.vue:119-136, 49-53).
- API-051 OK: the error path shows no API text, and the only message comes from TurnInput's `messageFor` (GameView.vue:121-136).
- API-052 / ENG-062 / API-053 / PRIV-005 OK: the trial notice is a fixed text rendered with `{{ }}`, and the history (with its AI-generated label) is still rendered by TurnHistory (GameView.vue:245-258, 241).
- ENG-013 / ENG-014 / ENG-043 OK: the investigation input is shown only when `phase === 'INVESTIGATION'` and the game is not blocked (GameView.vue:49-53).
- API-050 WARNING: after `WRONG_PHASE`, `keepInput` keeps an input with `mode="investigation"` on a game that has moved to RESOLUTION, so another Send gets `WRONG_PHASE` again until the page is reloaded; the text is kept as API-050 requires, but the player can only retry a turn that will fail (GameView.vue:49-53, 124, 268).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
