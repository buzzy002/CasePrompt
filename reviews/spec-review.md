Branch `f5-merge-check` (head a2d37c5) compared as `origin/main...f5-merge-check`; I reviewed 14 files (`reviews/` excluded). The worktree `/tmp/claude-1000/s/965798164915/scratchpad/f5` has no uncommitted changes, as you said.

There are no blockers and no missing tests, so the verdict is PASS. There are 2 warnings: a retired case's "Play again" shows a confusing message, and `docs/DESIGN.md` section 3 no longer matches the heading sizes.

### docs/DESIGN.md

- No spec rule applies; the new `ErrorCard` row (DESIGN.md:98) and the "button that navigates is a link" rule (DESIGN.md:104) match the code of `ErrorCard.vue` and `BaseButton.vue`.
- DESIGN.md section 3 WARNING: line 75 still says headings use the browser's default sizes, but the new views use `text-2xl` on `h1` (CasesView.vue:38, GamesView.vue:60) and `text-lg` on `h2` (CaseCard.vue:44); by its own rule 2 the file should be updated to match.

### frontend/src/App.vue

- Section 0 OK: the new "My games" link text is in English (App.vue:42).
- API-002 OK: the link is shown only when `auth.isLoggedIn`, and `/games` stays behind the `requiresAuth` guard (App.vue:42).

### frontend/src/api/errorMessages.spec.ts

- API-051 OK: both tests are named after the rule, use Vitest and import with `.js`, and they show that the text depends only on the code (errorMessages.spec.ts:6, errorMessages.spec.ts:14).

### frontend/src/api/errorMessages.ts

- API-051 / AI-052 OK: `errorCodeOf` returns the `ApiError` code, or `INTERNAL_ERROR` for any other error, so the text always comes from `MESSAGES` and never from `message` (errorMessages.ts:44).
- API-011 OK: no code outside the API-011 table is added; the import of `client.js` ends in `.js` and creates no import cycle (errorMessages.ts:1).

### frontend/src/api/formErrors.ts

- API-051 OK: the form message is still `messageFor(errorCodeOf(error))`, and VALIDATION_FAILED details are still only placed under their own field (formErrors.ts:32).

### frontend/src/components/CaseCard.vue

- ENG-063 OK: the card shows the scene only through `sceneImage`, `title` and `intro` (CaseCard.vue:38, CaseCard.vue:44, CaseCard.vue:47).
- ENG-061 OK: only `CaseView` fields reach the template (`side` and `actionLimit` are visible in 2.3); no secret field is reachable from `CaseView`.
- ENG-052 OK: `actionLimit` is labelled as "turns" (every turn counts, not just actions), with "1 turn" in the singular (CaseCard.vue:22).
- API-052 OK: title and intro are rendered with `{{ }}`, there is no `v-html`, and the thumbnail has an empty `alt` as DESIGN.md section 9 says (CaseCard.vue:40).
- Section 0 OK: the `DEFENCE` enum is compared in capitals and shown as "Defence" / "Prosecution", never as the raw value (CaseCard.vue:28).
- Section 0.1 OK: no configuration value is hard-coded; the turn count comes from the case (CaseCard.vue:22).

### frontend/src/components/common/BaseButton.vue

- DESIGN.md section 5 OK: with `to`, it renders a `RouterLink` that shares the same `variantClass`, and the button branch keeps the disabled look (BaseButton.vue:34, BaseButton.vue:43).
- Section 0 OK: the comments are in English; the two hover colours were already listed in DESIGN.md section 2 and are not new.

### frontend/src/components/common/ErrorCard.vue

- API-051 OK: the only error text is `messageFor(code)`, the prop is an `ErrorCode`, and there is no `message` prop (ErrorCard.vue:16).
- API-052 OK: the text is rendered with `{{ }}`, with `role="alert"`, on a `PaperCard` so `text-stamp` is never on the dark desk (ErrorCard.vue:15).

### frontend/src/composables/useStartGame.ts

- ENG-080 / ENG-082 / API-022 OK: Start and Play again both call `api.startGame(caseId)`, which is `POST /api/games { caseId }`, then open the new game (useStartGame.ts:28).
- ENG-083 OK: one start at a time (`startingKey` guard), so a double click cannot use two games of the quota (useStartGame.ts:24).
- API-002 OK: on UNAUTHENTICATED, `auth.handleApiError` clears the session and redirects to login (useStartGame.ts:32).
- API-051 OK: the error is kept as a code through `errorCodeOf`, never as a message (useStartGame.ts:33).
- CLAUDE.md OK: relative imports end in `.js`.

### frontend/src/views/CasesView.spec.ts

- CLAUDE.md OK: the tests use Vitest (`vi.fn`, `vi.mock`), every name starts with a rule ID, and imports end in `.js`.
- ENG-063 OK: a test checks that only the image, title, side, turn count and intro are shown, with no enum value on screen (CasesView.spec.ts:64).
- ENG-080 / ENG-083 / API-051 / API-002 OK: tests cover start-and-open, the double-click guard, QUOTA_EXHAUSTED with its fixed text and plans link, a non-`ApiError` error, and an expired session (CasesView.spec.ts:77, CasesView.spec.ts:89, CasesView.spec.ts:112, CasesView.spec.ts:131, CasesView.spec.ts:142).
- ENG-052 / CASE-037 OK: tests cover the singular "1 turn" and the empty list (CasesView.spec.ts:154, CasesView.spec.ts:162).

### frontend/src/views/CasesView.vue

- CASE-037 OK: the page shows exactly the active cases that `GET /api/cases` sends, with an empty-list message (CasesView.vue:22, CasesView.vue:54).
- API-051 OK: both the load error and the start error are shown through `ErrorCard` from their code; QUOTA_EXHAUSTED only adds a link to the plans (CasesView.vue:40, CasesView.vue:50).
- API-002 OK: a load failure goes through `auth.handleApiError` before the error code is kept (CasesView.vue:25).
- API-025 / API-055 OK: no plan name, limit or price is hard-coded; the quota error only links to `/plans` (CasesView.vue:41).
- API-052 OK: there is no `v-html`.

### frontend/src/views/GamesView.spec.ts

- CLAUDE.md OK: the tests use Vitest, every name starts with a rule ID, and imports end in `.js`.
- API-032 / ENG-081 / ENG-082 / ENG-083 / API-002 / ENG-080 OK: tests cover the order received with written-out labels and no enum values, the Resume links, Play again on the same case, "Starting…" only on the clicked row, QUOTA_EXHAUSTED, an expired session, and the empty list (GamesView.spec.ts:66, GamesView.spec.ts:81, GamesView.spec.ts:94, GamesView.spec.ts:111, GamesView.spec.ts:127, GamesView.spec.ts:145, GamesView.spec.ts:157).

### frontend/src/views/GamesView.vue

- GameSummary (5.3) OK: the page reads only `id`, `caseId`, `caseTitle`, `phase`, `outcome` and `startedAt`, all fields of `GameSummary` (GamesView.vue:95, GamesView.vue:110, GamesView.vue:121).
- API-032 OK: the whole list is shown in the order received (newest first, from the API), with no pagination (GamesView.vue:44, GamesView.vue:88).
- ENG-080 / ENG-081 OK: every game, finished or not, links to its own page, and unfinished games get Resume (GamesView.vue:95, GamesView.vue:127).
- ENG-082 OK: Play again on a finished game calls the same start request with `game.caseId` (GamesView.vue:121).
- ENG-043 OK: `GameSummary` has no `blocked` field, so a blocked game shows Resume to its readable page, and a new game of that case can still be started from the cases page (GamesView.vue:125).
- Section 0 OK: phases and outcomes are written out ("Trial", "Won", "Lost"), never shown as enum values (GamesView.vue:20, GamesView.vue:26).
- API-006 OK: `startedAt` is parsed from its ISO UTC string and only formatted for display (GamesView.vue:32).
- API-051 / API-002 / API-052 OK: errors go through `ErrorCard` from the code, a load failure goes through `handleApiError`, there is no `v-html`, and the "Lost" label in `text-stamp` sits on paper (GamesView.vue:47, GamesView.vue:62, GamesView.vue:103).
- CASE-037 WARNING: Play again is offered for every finished game, including games of a retired case; the API then answers NOT_FOUND, and the player sees "This page does not exist." This is the correct fixed text (API-051) but confusing on the games page (GamesView.vue:117).

### frontend/vite.config.ts

- No rule applies; pinning `TZ=UTC` for the tests touches no configuration constant of section 0.1 (vite.config.ts:16).

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
