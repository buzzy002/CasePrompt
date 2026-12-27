Uncommitted change to `.gitignore` is not part of the review.

Branch feat/f6-game-view compared as `origin/main...HEAD`: 10 files reviewed.

### frontend/src/components/common/PaperCard.spec.ts

- Section 0 OK: the test is in English and runs on Vitest (PaperCard.spec.ts:6).

### frontend/src/components/common/PaperCard.vue

- Section 0 OK: the comment and markup are in English, and the added `text-noir` is a theme variable, not a colour written into the component (PaperCard.vue:10, PaperCard.vue:16).

### frontend/src/components/game/EvidenceFile.vue

- ENG-090 OK: it lists every received item by `name` in the order received, marks only `evidence = true` items, and shows no `meaning` (EvidenceFile.vue:17-30).
- API-052 OK: item names are rendered with `{{ }}`, with no `v-html` (EvidenceFile.vue:23).
- ENG-061 OK: it reads only `code`, `name` and `evidence` from `ItemView` (EvidenceFile.vue:20-27).
- Section 0 OK: the texts are in English, and the evidence mark is the word "Evidence", not an enum value (EvidenceFile.vue:13-28).

### frontend/src/components/game/SceneHeader.vue

- ENG-063 OK: the player sees the scene only through the image, the title and the intro, with no `scene.description` or `scene.details` (SceneHeader.vue:15-21).
- API-041 OK: the image URL is built by `api.imageUrl` from the file name, with no path hard-coded in the component (SceneHeader.vue:16).
- API-052 OK: title and intro are rendered with `{{ }}` (SceneHeader.vue:20-21).

### frontend/src/components/game/TurnHistory.spec.ts

- API-052 OK: the test proves that markup in a narration and in a `result` is shown as text (TurnHistory.spec.ts:31-46).
- ENG-091 OK: the test checks the turn order and that `result` is a separate block (TurnHistory.spec.ts:36-46).
- API-053 OK: the test checks exactly one "AI-generated" label per turn (TurnHistory.spec.ts:48-53).

### frontend/src/components/game/TurnHistory.vue

- ENG-091 OK: it lists every turn in order with the player text, the labelled narration and the action `result` when there is one (TurnHistory.vue:17-43).
- ENG-060 OK: `result` is in its own block, never merged into the narration (TurnHistory.vue:36-42).
- ENG-062 / API-052 OK: the player text, narration and `result` are rendered with `{{ }}`, with no `v-html` (TurnHistory.vue:25, TurnHistory.vue:31, TurnHistory.vue:41).
- API-053 / PRIV-005 OK: every narration has the visible "AI-generated" label (TurnHistory.vue:29).

### frontend/src/components/game/outcomes.ts

- Section 0 OK: outcomes are shown as "Won", "Mixed" and "Lost", so the enum values `WIN`, `MIXED` and `LOSS` stay keys only and never appear on screen (outcomes.ts:5-9).
- 0.1 OK: the file holds no configuration constant, and its colours are theme classes from style.css (outcomes.ts:12-16).

### frontend/src/views/GameView.spec.ts

- ENG-081 OK: the tests cover the phase label, the counters and the ending of a finished game, and check that no enum value is shown (GameView.spec.ts:70-94, GameView.spec.ts:131-146).
- ENG-090 OK: a test checks the order received and the evidence mark (GameView.spec.ts:96-112).
- ENG-043 OK: a test checks the blocked message and that a new game of the same case is started (GameView.spec.ts:114-130).
- API-051 OK: a test checks that the fixed text of the code is shown and the API `message` is not (GameView.spec.ts:148-159).

### frontend/src/views/GameView.vue

- ENG-081 OK: it shows the phase, `actionsLeft` or `resolutionTurnsLeft`, the blocked state, the evidence file, the full history and the reached ending, all from `GET /api/games/:gameId` (GameView.vue:27-45, GameView.vue:89-132).
- ENG-092 OK: the page only calls `api.getGame`, never a turn route (GameView.vue:53).
- ENG-043 OK: a blocked game shows the GAME_BLOCKED text, and its button starts a new game of the same case through `POST /api/games` (GameView.vue:101-109).
- ENG-080 / ENG-082 OK: the new game is started through the shared `useStartGame`, and the watch on the route reloads the page for the new id (GameView.vue:63-69).
- API-051 OK: load and start errors are shown through `ErrorCard` from `code` only, with `errorCodeOf` falling back to INTERNAL_ERROR (GameView.vue:58, GameView.vue:74, GameView.vue:111).
- API-052 OK: the ending text and every other player-facing text use `{{ }}`, with no `v-html` (GameView.vue:131).
- API-002 OK: an UNAUTHENTICATED error goes to `auth.handleApiError`, which sends the player back to the login page (GameView.vue:57).
- ENG-063 OK: the scene is passed to `SceneHeader` as `sceneImage`, `title` and `intro` only (GameView.vue:83-87).
- Section 0 OK: phases are shown as "Investigation", "Trial" and "Case closed", and outcomes through `OUTCOME_LABELS`, so no enum value is on screen (GameView.vue:31, GameView.vue:41, GameView.vue:129).
- 0.1 OK: no constant of section 0.1 is hard-coded, and the low-counter threshold of 3 is a display choice, not a configuration value (GameView.vue:43).

### frontend/src/views/GamesView.vue

- Section 0 OK: the outcome labels and classes now come from the shared `outcomes.ts`, so the enum values are still never shown (GamesView.vue:10-13, GamesView.vue:98-105).
- API-052 OK: `caseTitle` and the labels are rendered with `{{ }}` (GamesView.vue:94, GamesView.vue:103).

### OPS-038

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
