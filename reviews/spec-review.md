Branch `f5-merge-check` (head 6598187) compared as `origin/main...f5-merge-check`, leaving out `reviews/`; 16 files reviewed. The main repository has no uncommitted changes. OPS-038: both `scripts/review.mjs` and `.github/workflows/spec-review.yml` exist.

### docs/DESIGN.md

- No rule applies. Checked against the code: sections 2, 3 and 5 describe what the code does. That covers the theme colours, the contrasts (stamp on paper 4.6, noir on paper 15.1, recomputed), the heading sizes, `ErrorCard`, the `to` prop and the two-layer paperclip.

### frontend/src/App.vue

- Section 0 OK: the new "My games" link is in English and only shows when logged in, matching the `requiresAuth` route (App.vue:42).
- API-052 OK: no `v-html`; the email is rendered with `{{ }}` (App.vue:47).

### frontend/src/api/errorMessages.spec.ts

- API-051 OK: the tests check that the text comes from `code`, and that a non-`ApiError` falls back to the INTERNAL_ERROR text (errorMessages.spec.ts:6, 14).
- CLAUDE.md conventions OK: uses Vitest, every `it` names a rule ID, relative imports end in `.js`.

### frontend/src/api/errorMessages.ts

- API-011 OK: every message matches the "Message to the player" column of API-011 and 3.4 word for word (errorMessages.ts:10-32).
- API-051 / AI-052 OK: `errorCodeOf` keeps only the code, and any error that is not an `ApiError` becomes `INTERNAL_ERROR` (errorMessages.ts:44).
- API-010 OK: the code read is the one `client.ts` takes from the API-010 body.

### frontend/src/api/formErrors.ts

- API-051 OK: the form message now comes from `messageFor(errorCodeOf(error))` (formErrors.ts:32), and `details` still go under their field as API-011 allows (formErrors.ts:25).

### frontend/src/components/CaseCard.vue

- ENG-063 OK: the only scene parts shown are `sceneImage`, `title` and `intro`, never the scene description or details (CaseCard.vue:38-47).
- ENG-061 / CaseView (5.3) OK: only CaseView fields are used: `id`, `title`, `side`, `actionLimit`, `intro`, `sceneImage`.
- ENG-052 OK: `actionLimit` is labelled as turns, singular for 1 (CaseCard.vue:22).
- Section 0 OK: `DEFENCE` is compared in capitals and shown as "Defence" or "Prosecution", never as the raw value (CaseCard.vue:28).
- 0.1 OK: the turn count comes from the case, not from a constant.
- API-052 OK: title and intro are rendered with `{{ }}` (CaseCard.vue:44, 47).
- API-041 OK: the image goes through `api.imageUrl` to the public image route (CaseCard.vue:39).
- DESIGN.md OK: the thumbnail has an empty `alt` (section 9) and the `h2` is `text-lg` bold (section 3) (CaseCard.vue:40, 44).

### frontend/src/components/common/BaseButton.vue

- DESIGN.md section 5 OK: with `to` set it renders a `RouterLink` that shares `variantClass` with the button, so the button classes are not copied by hand (BaseButton.vue:25, 33).

### frontend/src/components/common/ErrorCard.vue

- API-051 OK: the text is `messageFor(code)`; the component takes no message prop (ErrorCard.vue:16).
- API-052 OK: the text is rendered with `{{ }}`, no `v-html`.
- DESIGN.md section 2 OK: `text-stamp` sits on paper, never on the dark desk, with `role="alert"` (ErrorCard.vue:14-15).

### frontend/src/components/common/PaperCard.vue

- DESIGN.md section 2 OK: the card colours now come from the theme (`bg-paper`, `border-paper-edge`, `stroke-clip`) (PaperCard.vue:13).
- Accessibility OK: the two-layer paperclip is decoration only, with `aria-hidden` on the wrapper, `pointer-events-none` and `focusable="false"` (PaperCard.vue:25-26).
- DESIGN.md WARNING: the paperclip keeps a `drop-shadow` with a hard-coded `rgba(0,0,0,0.35)`. That contradicts section 4 ("only the paper card has a shadow") and is missing from the hard-coded values table in section 2 (PaperCard.vue:25).

### frontend/src/composables/useStartGame.ts

- ENG-080 / ENG-082 / API-022 OK: start and replay are the same `POST /api/games` with only `caseId`, and only one runs at a time (useStartGame.ts:24, 28).
- ENG-083 OK: no quota check or limit on the client; `QUOTA_EXHAUSTED` is shown from its code (useStartGame.ts:33).
- API-002 OK: `UNAUTHENTICATED` clears the session and goes back to the login page through `auth.handleApiError` (useStartGame.ts:32).
- API-051 OK: only the error code is kept (useStartGame.ts:33).

### frontend/src/style.css

- DESIGN.md section 2 OK: `paper` (#efe8d5) and `paper-edge` are theme variables, and `text-stamp` on paper measures 4.6:1, above 4.5 (style.css:17-18).

### frontend/src/views/CasesView.spec.ts

- CLAUDE.md conventions OK: uses Vitest (`vi.fn`, `vi.mock`), every `it` names a rule ID, relative imports end in `.js`.
- Rules covered OK: ENG-063, ENG-080 (including the double click), ENG-083 with API-051, API-002, ENG-052 (singular) and CASE-037 (empty list) each have a test (CasesView.spec.ts:456-559).

### frontend/src/views/CasesView.vue

- CASE-037 OK: the page shows `GET /api/cases` as sent (active cases only), with an empty-list message (CasesView.vue:22, 51).
- API-051 OK: both errors are shown through `ErrorCard` from their code (CasesView.vue:37, 47).
- API-025 / API-055 OK: the quota message links to the plans page without naming a plan or a price (CasesView.vue:38-44).
- API-002 OK: a load error goes through `auth.handleApiError` (CasesView.vue:25).

### frontend/src/views/GamesView.spec.ts

- CLAUDE.md conventions OK: uses Vitest, every `it` names a rule ID, relative imports end in `.js`, and dates are pinned to UTC through `vite.config.ts`.
- Rules covered OK: API-032 (order and labels), ENG-081 (Resume links), ENG-082 (Play again, "Starting…" on the clicked row only), ENG-083, API-002 and ENG-080 (empty list) each have a test (GamesView.spec.ts:706-803).

### frontend/src/views/GamesView.vue

- GameSummary (5.3) OK: only `id`, `caseId`, `caseTitle`, `phase`, `outcome` and `startedAt` are read, and they match the type in types.ts:84.
- API-032 OK: the whole list is shown in the order received, with no pagination (GamesView.vue:44).
- ENG-080 / ENG-081 OK: every game, finished or not, links to its own page, and unfinished games get a Resume link (GamesView.vue:92, 122).
- ENG-082 OK: Play again calls the same start with the game's `caseId` (GamesView.vue:118).
- ENG-043 OK: GameSummary has no `blocked` flag, so a blocked game shows Resume (its file and history stay readable). A new game of the case can still be started from the cases page.
- Section 0 OK: phases and outcomes are mapped to English labels and the enum values never appear on screen (GamesView.vue:20-30).
- API-052 / API-051 OK: `caseTitle` is rendered with `{{ }}` and errors go through `ErrorCard` (GamesView.vue:59, 69, 96).
- DESIGN.md OK: the outcome is written out, and "Lost" is `text-stamp` on paper (GamesView.vue:103).
- CASE-037 WARNING: Play again is offered for games of a retired case, because GameSummary cannot tell. The API then answers `NOT_FOUND` and the player sees "This page does not exist.", which follows the spec but is confusing next to a Play again button (GamesView.vue:114).
- WARNING: the Resume links stay clickable while a Play again is in flight, because a `BaseButton` with `to` cannot be disabled. If the player clicks one, the pending start still sends them to the new game afterwards (GamesView.vue:122, useStartGame.ts:29).

### frontend/vite.config.ts

- No rule applies. It only pins `TZ=UTC` for the tests, so the date tests give the same result on every machine.

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
