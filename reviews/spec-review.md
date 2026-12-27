Branch feat/f8-resolution-ui compared as `origin/main...HEAD`: 6 files reviewed.

Uncommitted changes (`.gitignore`) exist and are not part of the review.

OPS-038 OK: `/home/lenovo/Bureau/CasePrompt/scripts/review.mjs` and `/home/lenovo/Bureau/CasePrompt/.github/workflows/spec-review.yml` both exist.

### frontend/src/components/game/CourtHeader.vue

- ENG-061 OK: only visible case fields are shown: `resolutionCharacter`, `resolutionImage` and `title` (CourtHeader.vue:16-21).
- ENG-063 OK: no `scene.description` or `scene.details` is shown, and the scene header is replaced in the resolution, not extended (CourtHeader.vue:14-22).
- API-052 OK: the character and the title are rendered with `{{ }}`, no `v-html` (CourtHeader.vue:20-21).
- 0.1 OK: no configuration value is hard-coded, and the image URL comes from `api.imageUrl` (CourtHeader.vue:16).

### frontend/src/components/game/EndingCard.vue

- ENG-077 OK: the reached ending's outcome and text are shown from `EndingView` (EndingCard.vue:23-31).
- API-052 OK: the ending text is rendered with `{{ }}`, never `v-html` (EndingCard.vue:30).
- Section 0 OK: the outcome is shown through `OUTCOME_LABELS` ("Won", "Mixed", "Lost"), so the enum values never appear on screen (EndingCard.vue:28).
- ENG-082 OK: "Play again" emits `replay`, which GameView maps to `startGame(case.id)`, the same `POST /api/games` as a start (EndingCard.vue:34, GameView.vue:254).

### frontend/src/components/game/GoToTrialButton.vue

- API-054 OK: the first "Go to trial" click only shows a confirmation in place, and `api.goToTrial` is called only from the confirm button (GoToTrialButton.vue:30-34, 44-58, 80-82).
- ENG-015 OK: the request sends only the game id with no body, and "Keep investigating" or Escape cancel without a call (GoToTrialButton.vue:36-42, 49).
- API-051 OK: the error text comes from `messageFor(errorCode)`, never from the API's `message` (GoToTrialButton.vue:72).
- API-002 OK: an expired session goes through `auth.handleApiError` (GoToTrialButton.vue:52).
- API-052 OK: no `v-html`, and every text is rendered with `{{ }}` (GoToTrialButton.vue:61-86).

### frontend/src/components/game/TurnHistory.vue

- ENG-091 OK: every turn is still listed in order, and the "Trial" heading is added only above the first `RESOLUTION` turn (TurnHistory.vue:13-18, 48-53).
- API-053 / PRIV-005 OK: every narration still carries the "AI-generated" label (TurnHistory.vue:65-67).
- API-052 / ENG-062 OK: the player text, narration and `result` are rendered with `{{ }}` (TurnHistory.vue:59, 69, 83).

### frontend/src/views/GameView.spec.ts

- API-054 OK: a test checks that `goToTrial` is not called before confirmation, nor after "Keep investigating", and is called exactly once after confirming (GameView.spec.ts:360-377).
- API-050 / API-051 OK: a test checks that a refused trial shows the message from the code, never the developer text, and keeps the typed text (GameView.spec.ts:426-445).
- ENG-072 / ENG-077 OK: tests cover the last-reply notice and the ending shown after a final resolution turn (GameView.spec.ts:379-404).
- Test naming OK: tests use Vitest `vi.fn()` and are named after rule IDs.

### frontend/src/views/GameView.vue

- ENG-015 OK: "Go to trial" is offered only in a non-blocked `INVESTIGATION` (GameView.vue:54-56, 316-321), and refusals with `WRONG_PHASE`, `GAME_FINISHED` or `GAME_BLOCKED` reload the game (GameView.vue:166-169).
- API-050 OK: `TurnInput` stays mounted when the game moves from investigation to resolution, and `keepInput` keeps it after `WRONG_PHASE`, so the typed text survives (GameView.vue:48-52, 160-164, 303-315).
- API-057 OK: the input limit is still `game.playerTextMax`, never hard-coded (GameView.vue:309).
- ENG-063 OK: `SceneHeader` (image, title, intro) is used only in the investigation, and `CourtHeader` shows only visible resolution fields (GameView.vue:205-219).
- ENG-077 OK: `applyTurn` stores `result.ending`, and the ending card is shown once the game is `FINISHED` (GameView.vue:126, 249-255).
- ENG-043 OK: a blocked game shows no input, no "Go to trial" and no last-reply notice (GameView.vue:51, 55, 63).
- 0.1 OK: no configuration constant is hard-coded, and `resolutionTurnsLeft === 1` is the final-turn definition of ENG-072, not a constant (GameView.vue:59-64).
- API-052 OK: no `v-html` in the template.
- ENG-072 WARNING: the final-turn notice hard-codes "Last reply: the judge will decide." instead of using `game.case.resolutionCharacter`, so it is wrong for a case whose resolution character is not a judge (GameView.vue:298).

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
