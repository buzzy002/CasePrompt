Branch feat/n5-mobile, commit d25d9c31fb0a92e6615d777489586f2f369d8a4b reviewed against `origin/dev...d25d9c31fb0a92e6615d777489586f2f369d8a4b` (origin/dev = 1977d44). 19 files reviewed.

The PR is front end only. It changes layout, touch-target sizes, safe-area padding, the folding evidence file on phones, and the scrolling when the phone keyboard opens. N5 has no section in chapter 7, so chapter 7 has no status to update. The two files of OPS-038 exist (`scripts/review.mjs`, `.github/workflows/spec-review.yml`). Opening an item of the evidence file (N19, 7.7, *planned*) is not in this branch, and that is not a defect.

### frontend/index.html

- 0.1 OK: the viewport meta tag gains `viewport-fit=cover` and `interactive-widget=resizes-content`, and it holds no configuration value (index.html:6-9).

### frontend/src/App.vue

- 0.1 OK: only the padding and touch-target classes change, and no plan name, limit or other configuration value is hard-coded (App.vue:27-74).
- OPS-023 OK: the Admin link is still shown only when `auth.isAdmin` (App.vue:47-53).

### frontend/src/components/LegalFooter.vue

- PRIV-004 OK: the `/legal` link is kept unchanged, with a taller touch target only (LegalFooter.vue:9-14).

### frontend/src/components/UserMenu.vue

- API-052 OK: the email is still rendered with `{{ }}`, and below `sm` it is only visually hidden (`max-sm:sr-only`) (UserMenu.vue:79-81).
- 0.1 OK: no configuration value, and the colours are theme classes (UserMenu.vue:57-130).

### frontend/src/components/admin/SimulatedFailureSwitch.vue

- OPS-023 OK: the switch and its options are unchanged, and only the height of each line on touch screens changes (SimulatedFailureSwitch.vue:90-97).

### frontend/src/components/common/BaseButton.vue

- 0.1 OK: only the padding on touch screens changes, with no hard-coded value (BaseButton.vue:37, 46).

### frontend/src/components/common/BaseInput.vue

- 0.1 OK: a 16 px font and a 44 px minimum height on touch screens, and no length limit is hard-coded (BaseInput.vue:54).

### frontend/src/components/common/BaseSelect.spec.ts

- No rule applies: the new test checks a focus behaviour that the spec does not regulate, and it uses Vitest and `nextTick` (BaseSelect.spec.ts:53-62).

### frontend/src/components/common/BaseSelect.vue

- 0.1 OK: focusing the button on click, plus touch-target classes, with no configuration value (BaseSelect.vue:79-81, 109, 147).

### frontend/src/components/game/EvidenceFile.spec.ts

- ENG-090 OK: the new tests check that the folded list keeps every item and shows the count, and that the new items are labelled once the list is open (EvidenceFile.spec.ts:34-61).

### frontend/src/components/game/EvidenceFile.vue

- ENG-090 OK: every item received is still listed in the order received, evidence items stay marked, and below `md` the list is only visually folded behind a Show/Hide button with `aria-expanded` and `aria-controls` (EvidenceFile.vue:40-90).
- ENG-061 OK: only `code`, `name` and `evidence` of `ItemView` are used, and no `meaning` is shown (EvidenceFile.vue:76-89).
- API-052 OK: item names and the count are rendered with `{{ }}`, with no `v-html` (EvidenceFile.vue:53, 55, 80).
- ENG-043 OK: the evidence file stays readable on a blocked game, because folding depends only on the local `open` state (EvidenceFile.vue:17).

### frontend/src/components/game/SceneHeader.vue

- ENG-063 OK: the player still sees only the image, the title and `intro`, and only the padding of `summary` changes (SceneHeader.vue:28-31).
- API-052 OK: the intro is still rendered with `{{ }}` (SceneHeader.vue:31).

### frontend/src/components/game/SceneImage.vue

- ENG-063 OK: only the height of the Close button changes, and no scene text is added (SceneImage.vue:47).

### frontend/src/components/game/TurnInput.vue

- API-057 OK: the limit still comes from the `maxLength` prop (`GameView.playerTextMax`) and is counted as `[...text.value.trim()].length`, and the change only affects the font size and height (TurnInput.vue:30-31, 87-89).
- API-050 OK: the text is still cleared only on success and kept on error (TurnInput.vue:46-53).
- API-051 OK: the error message is still chosen from `code` with `messageFor` (TurnInput.vue:75-77).

### frontend/src/views/AccountView.vue

- API-055 OK: the plan name still comes from `planName`, and only the touch target of the link changes (AccountView.vue:92-100).

### frontend/src/views/AdminView.vue

- OPS-023 OK: the tabs are unchanged, and only their padding changes (AdminView.vue:36).

### frontend/src/views/GameView.spec.ts

- No rule applies: the new tests cover the keyboard scrolling (no spec rule), using `vi.stubGlobal` and `vi.mocked` (GameView.spec.ts:517-554).

### frontend/src/views/GameView.vue

- API-050 OK: the new `focusin` / `focusout` handlers only add and remove a `visualViewport` resize listener, and they never touch the input or its text (GameView.vue:115-127, 329-330).
- API-054 OK: `GoToTrialButton` is unchanged and still rendered only when `canGoToTrial` (GameView.vue:341-346).
- ENG-090 OK: the evidence file now sticks to the top on phones instead of coming after the game, and it still receives the whole `game.evidenceFile` (GameView.vue:238-242).
- 0.1 OK: `max-md:bg-bg-dark` is the theme variable `--color-bg-dark` of style.css, and no colour or configuration value is hard-coded (GameView.vue:328).

### frontend/src/views/GamesView.vue

- ENG-080 OK: every game is still linked and readable, and only the touch targets change (GamesView.vue:73-95).

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
