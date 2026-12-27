Branch `essai/game-layout` compared as `origin/main...HEAD`. 18 files reviewed.

The working tree has one uncommitted change, in `.gitignore`. It is not part of this review.

### docs/DESIGN.md

- No rule applies.

### frontend/src/App.vue

- 0.1 OK: the new class on `<main>` is layout only and hard-codes no configuration value (App.vue:66-69).
- API-052 OK: the `RouterView` wrapper and the email in the header are rendered with `{{ }}`, and there is no `v-html` (App.vue:48-50).

### frontend/src/components/common/PaperCard.spec.ts

- No rule applies (a design test of the paper text colour).

### frontend/src/components/common/PaperCard.vue

- 0.1 OK: the new `compact` prop only changes the padding, and the colours come from theme variables (`text-noir`, `bg-paper`, `--color-clip-shadow`) (PaperCard.vue:19-20, 32).

### frontend/src/components/game/EvidenceFile.spec.ts

- ENG-090 OK: the spec checks that only evidence items carry the mark, plus a word for screen readers (EvidenceFile.spec.ts:10-18).

### frontend/src/components/game/EvidenceFile.vue

- ENG-090 OK: it lists every owned item by name, in the order the API sends, marks only `evidence = true` items, and has no `meaning` field to show (EvidenceFile.vue:29-36).
- API-052 OK: item names are rendered with `{{ item.name }}`, never `v-html` (EvidenceFile.vue:34).
- Section 0 OK: no enum value appears on screen, only the words "evidence" and "Evidence" (EvidenceFile.vue:21, 35).

### frontend/src/components/game/FolderPanel.spec.ts

- No rule applies (a design test of the folder component).

### frontend/src/components/game/FolderPanel.vue

- 0.1 OK: the colours are theme variables (`bg-kraft`, `border-kraft-dark`, `bg-paper-edge`), and the title goes through `{{ title }}` (FolderPanel.vue:13-15, 22, 27).

### frontend/src/components/game/SceneHeader.vue

- ENG-063 OK: the player sees only `sceneImage`, `title` and `intro`; `scene.description` and `scene.details` are not in `CaseView` and are not rendered (SceneHeader.vue:6-13, 18-30).
- API-052 OK: the title and the intro are rendered with `{{ }}` (SceneHeader.vue:23, 29).

### frontend/src/components/game/SceneImage.spec.ts

- No rule applies (a behaviour test of the image viewer).

### frontend/src/components/game/SceneImage.vue

- ENG-063 OK: it shows only the scene image, through the public image route URL passed in by `SceneHeader` (SceneImage.vue:24, 40-44).
- 0.1 OK: the colours are theme variables (`bg-noir`, `text-cream`, `border-paper`, `backdrop:bg-noir/30`) (SceneImage.vue:26, 37, 43).

### frontend/src/components/game/TurnHistory.spec.ts

- ENG-091, API-052, API-053 OK: the spec checks the turn order, the separate result block, markup shown as plain text, and one "AI-generated" label per narration (TurnHistory.spec.ts:32-54).

### frontend/src/components/game/TurnHistory.vue

- ENG-091 OK: each stored turn is listed in order with its player text, its narration and the action's `result` when there is one (TurnHistory.vue:35-71).
- ENG-060 OK: `result` sits in its own block and is never merged into the narration (TurnHistory.vue:58-70).
- ENG-062 / API-052 OK: player text, narration and result are rendered with `{{ }}`, never `v-html` (TurnHistory.vue:44, 54, 68).
- API-053 / PRIV-005 OK: every narration carries the "AI-generated" label (TurnHistory.vue:50-52).

### frontend/src/components/game/outcomes.ts

- Section 0 OK: the outcome enum values are turned into on-screen labels, so `WIN`, `MIXED` and `LOSS` never appear (outcomes.ts:5-9).
- 0.1 OK: the outcome colours are theme classes (`text-won`, `text-mixed`, `text-stamp`) (outcomes.ts:12-16).

### frontend/src/style.css

- 0.1 OK: the new scroll bar colour uses the theme variable `--color-kraft-dark`, and `#app` gets layout only (style.css:51, 55-61).

### frontend/src/views/GameView.spec.ts

- ENG-081, ENG-090, ENG-043, ENG-063, API-051, API-052 OK: the tests cover the phase and counter (no enum on screen), evidence order, the blocked game and new start, the finished ending as text, the scene, and the load error message chosen from `code` (GameView.spec.ts:69-197).

### frontend/src/views/GameView.vue

- ENG-081 / ENG-092 OK: the screen reads the game with `api.getGame` only and shows the phase, actions or replies left, blocked state, evidence file, history and the reached ending (GameView.vue:28-46, 53, 104-166).
- ENG-043 OK: a blocked game shows the `GAME_BLOCKED` message, keeps the history and evidence readable, and offers a new game of the same case (GameView.vue:111-119).
- API-051 OK: load and start errors are shown through `ErrorCard`, which picks its text from `code`, never from `message` (GameView.vue:83, 111, 121; ErrorCard.vue:16).
- API-052 OK: the ending text and outcome label are rendered with `{{ }}`, never `v-html` (GameView.vue:141, 144).
- Section 0 OK: phase and outcome enum values are mapped to "Investigation", "Trial", "Case closed" and the outcome labels, so none appears on screen (GameView.vue:32, 42, 141).
- API-057 OK: this read-only screen has no input field yet, so the `playerTextMax` limit has nothing to apply to; sending a turn is step F7 (GameView.vue:73-170).
- 0.1 OK: no configuration constant is hard-coded, and the counter uses the theme colour `text-stamp-light` (GameView.vue:159).

### frontend/src/views/GamesView.vue

- Section 0 OK: the outcome labels and classes now come from the shared `outcomes.ts`; the phase labels are unchanged, and no enum value reaches the screen (GamesView.vue:10-13, 24-28, 98-105).
- API-052 OK: case titles and labels are rendered with `{{ }}` (GamesView.vue:94, 103, 105).

OPS-038 OK: `/home/lenovo/Bureau/CasePrompt/scripts/review.mjs` and `/home/lenovo/Bureau/CasePrompt/.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
