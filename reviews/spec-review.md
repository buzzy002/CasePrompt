Branch `f5-merge-check` (head e6200a0) compared as `origin/main...f5-merge-check`, leaving out `reviews/`: 16 files reviewed. The worktree has no uncommitted changes, and the review covers committed refs only.

### docs/DESIGN.md

- No rule applies. I checked it against the code anyway and it matches: theme colours, ErrorCard, BaseButton `to`, heading sizes, the paperclip figures and the contrasts. stamp on paper is 4.6, noir on paper is 15.1, and from #ebe4d1 stamp drops to about 4.45.

### frontend/src/App.vue

- Section 0 OK: the new "My games" link is English text and is shown only when signed in (App.vue:42).
- API-052 OK: no `v-html`, the email is rendered with `{{ }}` (App.vue:47).

### frontend/src/api/errorMessages.spec.ts

- API-051 OK: the tests check that the code picks the fixed text, that the developer `message` is ignored, and that a non-ApiError falls back to INTERNAL_ERROR (errorMessages.spec.ts:6, errorMessages.spec.ts:14).
- Conventions OK: Vitest, rule IDs in the test names, relative imports end in `.js` (errorMessages.spec.ts:1-3).

### frontend/src/api/errorMessages.ts

- API-011 OK: the message table still holds exactly the 20 codes of API-011, with the spec's texts (errorMessages.ts:10-32).
- API-051 OK: `errorCodeOf` takes the code from an ApiError and maps any other error to INTERNAL_ERROR, so the text never comes from `message` (errorMessages.ts:44-46).

### frontend/src/api/formErrors.ts

- API-051 OK: the refactor keeps the message chosen from `errorCodeOf(error)` (formErrors.ts:32).
- API-011 OK: `details` are still shown only for VALIDATION_FAILED, under their field, which API-011 allows (formErrors.ts:25-31).

### frontend/src/components/CaseCard.vue

- ENG-063 OK: the player sees the scene only through `sceneImage`, `title` and `intro` (CaseCard.vue:38-47).
- ENG-061 OK: only CaseView fields are shown (title, side, actionLimit, intro, sceneImage), all marked visible in 2.3 (CaseCard.vue:44-47).
- ENG-052 OK: `actionLimit` is shown as a number of turns, singular for 1, which matches that it counts every turn (CaseCard.vue:22-26).
- Section 0 OK: the side enum goes through a label and never appears on screen (CaseCard.vue:28-30).
- API-052 OK: title and intro use `{{ }}`, no `v-html` (CaseCard.vue:44-47).
- CASE-003 / API-041 OK: the image URL is built by `api.imageUrl` from the bare file name (CaseCard.vue:39).

### frontend/src/components/common/BaseButton.vue

- Section 0 OK: the new `to` prop renders a RouterLink with the same variant classes, with English comments (BaseButton.vue:33-40).
- API-052 OK: the content comes from a slot, no `v-html` (BaseButton.vue:39).

### frontend/src/components/common/ErrorCard.vue

- API-051 OK: the only error text is `messageFor(code)`, never the API's `message` (ErrorCard.vue:16).
- API-052 OK: the text is rendered with `{{ }}` (ErrorCard.vue:16).

### frontend/src/components/common/PaperCard.vue

- Section 0 OK: only the theme classes and the SVG path changed, and the comment is in English (PaperCard.vue:13-35).

### frontend/src/composables/useStartGame.ts

- ENG-080 / ENG-082 / API-022 OK: start and replay are the same `POST /api/games { caseId }` call, which then opens the new game (useStartGame.ts:28-29).
- ENG-083 OK: QUOTA_EXHAUSTED is kept as a code for the page to show; nothing is hard-coded about quotas (useStartGame.ts:33).
- API-002 OK: UNAUTHENTICATED goes through `auth.handleApiError`, which clears the session and redirects to the login page (useStartGame.ts:32).
- API-051 OK: the error is stored as an ErrorCode, not as text (useStartGame.ts:33).
- Conventions OK: relative imports end in `.js` (useStartGame.ts:3-6).

### frontend/src/style.css

- Section 0 / 0.1 OK: these are only theme colours (`--color-paper`, `--color-paper-edge`), with no configuration constant and an English comment (style.css:15-18).

### frontend/src/views/CasesView.spec.ts

- ENG-063 / ENG-080 / ENG-083 / API-051 / API-002 / ENG-052 / CASE-037 OK: each behaviour has a Vitest test named after its rule, using the real router and its guard (CasesView.spec.ts:409-512).
- Conventions OK: `vi.fn()` and `vi.mock`, relative imports end in `.js` (CasesView.spec.ts:350-363).

### frontend/src/views/CasesView.vue

- CASE-037 OK: the page shows the list exactly as `GET /api/cases` returns it (active cases only), with an empty-list message (CasesView.vue:22, CasesView.vue:51-53).
- API-002 OK: a load failure goes through `auth.handleApiError` (CasesView.vue:25).
- API-051 OK: errors are shown through ErrorCard from their code, and QUOTA_EXHAUSTED only adds a "See the plans" link, not a new error text (CasesView.vue:37-47).
- API-025 / API-055 OK: no plan name, limit or price is hard-coded, only a link to the plans page (CasesView.vue:38-44).
- API-052 OK: no `v-html` (CasesView.vue:33-66).

### frontend/src/views/GamesView.spec.ts

- API-032 / ENG-081 / ENG-082 / ENG-083 / API-002 / ENG-080 OK: each behaviour has a Vitest test named after its rule, and the date test is stable because the time zone is pinned (GamesView.spec.ts:659-756).
- Conventions OK: Vitest, relative imports end in `.js` (GamesView.spec.ts:1-10).

### frontend/src/views/GamesView.vue

- API-032 OK: the whole list is shown in the order received (newest first), without pagination (GamesView.vue:44, GamesView.vue:86).
- GameSummary (5.3) OK: only `id`, `caseId`, `caseTitle`, `phase`, `outcome` and `startedAt` are read (GamesView.vue:86-118).
- ENG-080 / ENG-081 OK: every game links to its page, and unfinished games get "Resume" (GamesView.vue:92-97, GamesView.vue:122-127).
- ENG-082 OK: "Play again" on a finished game sends the same start request for `game.caseId` (GamesView.vue:114-121).
- Section 0 OK: phase and outcome enums go through English labels and never appear on screen (GamesView.vue:20-30, GamesView.vue:105-107).
- API-002 OK: a load failure goes through `auth.handleApiError` (GamesView.vue:47).
- API-051 OK: errors are shown through ErrorCard from their code (GamesView.vue:59-69).
- API-052 OK: `caseTitle` and the labels use `{{ }}`, no `v-html` (GamesView.vue:96-108).
- ENG-043 WARNING: a blocked game shows only "Resume", because GameSummary has no `blocked` field, so the row cannot offer the "Start a new one" that GAME_BLOCKED tells the player to do; a new game is still possible from the cases page, so no rule is broken (GamesView.vue:122).
- CASE-037 WARNING: "Play again" also appears on finished games of a retired case, where it always fails with NOT_FOUND and the text "This page does not exist."; that is correct per API-011 but confusing (GamesView.vue:114).

### frontend/vite.config.ts

- Section 0 OK: the only change pins `TZ=UTC` for the tests, with an English comment (vite.config.ts:906-908 in the diff, `test.env`).

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist on the branch.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
