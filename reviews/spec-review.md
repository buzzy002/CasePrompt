Branch feat/f6-game-layout compared with `origin/main...HEAD`: 15 files reviewed. The uncommitted change to `.gitignore` is not part of this review.

OPS-038 check: `/home/lenovo/Bureau/CasePrompt/scripts/review.mjs` and `/home/lenovo/Bureau/CasePrompt/.github/workflows/spec-review.yml` both exist.

### docs/DESIGN.md

No rule applies.

### frontend/src/App.vue

- 0.1 OK: the only change is a layout class on `<main>`, chosen from the route name `game`, and no configuration value is hard-coded (App.vue:66-69).
- API-052 OK: no `v-html`, and the user's email is still rendered with `{{ }}` (App.vue:48-50).

### frontend/src/components/common/PaperCard.vue

- 0.1 OK: the new `compact` prop only switches the padding classes, and colours stay theme tokens (`bg-paper`, `border-paper-edge`, `text-noir`) (PaperCard.vue:18-21).

### frontend/src/components/game/EvidenceFile.spec.ts

- ENG-090 OK: the test checks that only `evidence = true` items get the mark and the "Evidence" word for screen readers, and that an empty file shows its empty text (EvidenceFile.spec.ts:10-31).

### frontend/src/components/game/EvidenceFile.vue

- ENG-090 OK: every owned item is listed by `name` in the order received, evidence items are marked, and `meaning` is never shown (ItemView has no such field) (EvidenceFile.vue:29-36).
- API-052 OK: item names are rendered with `{{ item.name }}`, and there is no `v-html` (EvidenceFile.vue:34).
- ENG-061 OK: only `code`, `name` and `evidence` of ItemView are used (EvidenceFile.vue:30-35).
- 0.1 OK: colours come from theme tokens (`text-stamp`), none is hard-coded (EvidenceFile.vue:18, 31).

### frontend/src/components/game/FolderPanel.spec.ts

- No spec rule requires this test, and it checks only the layout of DESIGN.md: no finding.

### frontend/src/components/game/FolderPanel.vue

- API-052 OK: the title is rendered with `{{ title }}`, and the slots carry the callers' content, with no `v-html` (FolderPanel.vue:15).
- 0.1 OK: colours are theme tokens (`bg-kraft`, `border-kraft-dark`, `bg-paper-edge`, `text-noir`), none is hard-coded (FolderPanel.vue:13, 22, 28).

### frontend/src/components/game/SceneHeader.vue

- ENG-063 OK: the player sees only the scene image, the title and `intro`, and neither `scene.description` nor `scene.details` is used or reachable through CaseView (SceneHeader.vue:18-30).
- API-052 OK: the title and intro are rendered with `{{ }}` (SceneHeader.vue:23, 29).

### frontend/src/components/game/SceneImage.spec.ts

- No spec rule requires this test, and it covers only the image viewer's behaviour: no finding.

### frontend/src/components/game/SceneImage.vue

- ENG-063 OK: it only shows the `scene.image` URL it is given, with an alt text built from the title, so no secret scene field is shown (SceneImage.vue:24, 41-45).
- API-052 OK: no `v-html`, and the labels are static text (SceneImage.vue:25-30, 46-51).
- 0.1 OK: colours are theme tokens (`bg-noir`, `text-cream`, `backdrop:bg-noir/30`, `border-paper`), none is hard-coded (SceneImage.vue:26, 37, 44, 48).

### frontend/src/components/game/TurnHistory.spec.ts

- API-052 OK: the test checks that markup in a narration and in a `result` is shown as plain text (TurnHistory.spec.ts:32-35, 56-70).
- API-053 OK: the test checks that each narration carries exactly one "AI-generated" label (TurnHistory.spec.ts:49-54, 63).
- ENG-091 OK: the test checks the turn order and that `result` sits in its own block (TurnHistory.spec.ts:37-47).

### frontend/src/components/game/TurnHistory.vue

- ENG-091 OK: every TurnView is listed in order, with the player text, the narration and the triggered action's `result` when it is not null (TurnHistory.vue:35-71).
- ENG-060 OK: `result` is a separate block ("What you found") and is never merged into the narration (TurnHistory.vue:58-70).
- API-052 / ENG-062 OK: the player text, narration and `result` are rendered with `{{ }}`, and there is no `v-html` (TurnHistory.vue:44, 54, 68).
- API-053 / PRIV-005 OK: every narration carries the "Game master · AI-generated" label (TurnHistory.vue:50-52).
- 0.1 OK: colours are theme tokens (`bg-noir`, `text-kraft`, `border-kraft-dark`, `border-stamp`, `bg-kraft`), none is hard-coded (TurnHistory.vue:41-42, 49, 61).

### frontend/src/style.css

- 0.1 OK: the new `scrollbar-color` uses the theme variable `--color-kraft-dark`, and `#app` gains only flex layout properties (style.css:51, 55-57).

### frontend/src/views/GameView.spec.ts

- ENG-090 OK: the test checks the order received and that only evidence items are marked (GameView.spec.ts:96-112).
- ENG-063 OK: the test checks that the scene is shown through its image, title and intro (GameView.spec.ts:149-158).
- API-051 OK: the existing tests still check that errors show the fixed text of their code and never `message` (GameView.spec.ts:114-130, 187-197).

### frontend/src/views/GameView.vue

- ENG-081 OK: the screen still shows the phase, the actions or replies left, the blocked state, the evidence file, the full history and the reached ending (GameView.vue:94-166).
- ENG-061 / ENG-063 OK: only CaseView fields `title`, `intro` and `sceneImage` reach the scene, and the ending shows only the `outcome` label and `text` (GameView.vue:97-103, 132-146).
- API-051 OK: errors are shown through `ErrorCard` by `code`, never by `message` (GameView.vue:83, 111, 121).
- API-052 OK: the ending text is rendered with `{{ game.ending.text }}`, and there is no `v-html` (GameView.vue:143-145).
- DATA-002 / section 0 OK: enum values are never shown on screen; phase and outcome go through the labels "Investigation", "Trial", "Case closed" and `OUTCOME_LABELS` (GameView.vue:31-45, 141).
- 0.1 OK: the low-counter threshold of 3 is a presentation choice from DESIGN.md and not a section 0.1 constant, and no configuration value is hard-coded (GameView.vue:44).

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
