Branch compared: `origin/main...f5-merge-check` (head a333c9f, used as HEAD). 15 files reviewed, `reviews/` left out. The main worktree has no uncommitted changes.

### docs/DESIGN.md

- No rule applies. Its new text (the `ErrorCard` row, the `BaseButton` `to` rule, `h1` `text-2xl` / `h2` `text-lg`) matches the code of the branch.

### frontend/src/App.vue

- Section 0 OK: the new "My games" link is in English and only shows when signed in (App.vue:42).
- API-052 OK: no `v-html`; the email is rendered with `{{ }}` (App.vue:47).

### frontend/src/api/errorMessages.spec.ts

- API-051 OK: tests check that the text comes from `code`, and that a non-`ApiError` gives the `INTERNAL_ERROR` text (errorMessages.spec.ts:6, errorMessages.spec.ts:14).
- CLAUDE.md conventions OK: Vitest, `.js` relative imports, test names start with the rule ID (errorMessages.spec.ts:1-3).

### frontend/src/api/errorMessages.ts

- API-051 / AI-052 OK: `errorCodeOf` maps any non-`ApiError` to `INTERNAL_ERROR`, so the shown text always comes from the fixed table (errorMessages.ts:44).
- API-011 OK: the `MESSAGES` table holds exactly the codes of 5.2, with the texts of API-011 and 3.4, and adds no new code (errorMessages.ts:10-31).

### frontend/src/api/formErrors.ts

- API-051 OK: the refactor keeps `messageFor(errorCodeOf(error))`, so the text still comes from the code only (formErrors.ts:31).
- API-010 OK: `details` is still only read for `VALIDATION_FAILED` (formErrors.ts:24).

### frontend/src/components/CaseCard.vue

- ENG-063 OK: the scene appears only through `sceneImage`, `title` and `intro`; `resolutionCharacter` and `resolutionImage` are not shown (CaseCard.vue:31-40).
- ENG-061 / CaseView (5.3) OK: only `CaseView` fields are read (CaseCard.vue:103).
- ENG-052 OK: `actionLimit` is labelled as turns, with "1 turn" in the singular (CaseCard.vue:115-119).
- Section 0 OK: the `DEFENCE` / `PROSECUTION` enum values are turned into "Defence" / "Prosecution" before display (CaseCard.vue:121-123).
- Section 0.1 OK: no configuration constant is hard-coded; the turn count comes from the case.
- API-052 OK: title and intro are rendered with `{{ }}`, with no `v-html` (CaseCard.vue:137-140).
- ENG-080 OK: Start emits the case id, and every button is disabled while a start runs (CaseCard.vue:143).

### frontend/src/components/common/BaseButton.vue

- No SPEC rule applies to this component change. It matches DESIGN.md section 5: with `to`, it renders a `RouterLink` with the same variant classes, and no new hex value is added (BaseButton.vue:26-37).

### frontend/src/components/common/ErrorCard.vue

- API-051 OK: the text is `messageFor(code)`; the API `message` is never received or shown (ErrorCard.vue:236).
- API-052 OK: the text is rendered with `{{ }}` (ErrorCard.vue:236).
- DESIGN.md section 2 OK: `text-stamp` sits on a paper card, never on the dark desk (ErrorCard.vue:234-235).

### frontend/src/components/common/PaperCard.vue

- No SPEC rule applies. The paperclip change (`h-12` instead of `h-14`) checks out: with the 20x56 viewBox scaled to 48 px, the clip ends about 27 px below the top edge, before the 32 px padding (PaperCard.vue:21).

### frontend/src/composables/useStartGame.ts

- ENG-080 / ENG-082 / API-022 OK: start and replay are the same `POST /api/games` with `{ caseId }`, and a second start is ignored while one runs (useStartGame.ts:290-294).
- API-002 OK: `UNAUTHENTICATED` goes through `auth.handleApiError`, which clears the session and redirects to the login page (useStartGame.ts:298).
- API-051 OK: the error is kept as a code (`errorCodeOf`), never as a message (useStartGame.ts:299).
- CLAUDE.md conventions OK: relative imports end in `.js` (useStartGame.ts:269-272).

### frontend/src/views/CasesView.spec.ts

- ENG-063, ENG-080, ENG-083, API-051, API-002, ENG-052 and CASE-037 OK: each behaviour has a Vitest test named after its rule ID, and the API is mocked with `vi.fn()` (CasesView.spec.ts:376-479).
- No rule requiring a test (ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024, OPS-003) concerns this front-end step.

### frontend/src/views/CasesView.vue

- CASE-037 OK: the page lists the cases as `GET /api/cases` sends them (active only) and shows a message for an empty list (CasesView.vue:507, CasesView.vue:539).
- ENG-083 / API-051 OK: `QUOTA_EXHAUSTED` shows its fixed text in an `ErrorCard`, with a link to the plans page (CasesView.vue:525-533).
- API-025 / API-055 OK: no plan name, limit or price is hard-coded; only a link to `/plans` (CasesView.vue:528).
- API-002 OK: a load failure goes through `auth.handleApiError` (CasesView.vue:510).
- API-052 OK: no `v-html` (CasesView.vue:521-554).

### frontend/src/views/GamesView.spec.ts

- API-032, ENG-081, ENG-082, ENG-083, API-002 and ENG-080 OK: each behaviour has a Vitest test named after its rule ID, including "Starting…" on the clicked row only and a check that no enum value appears on screen (GamesView.spec.ts:626-723).

### frontend/src/views/GamesView.vue

- GameSummary (5.3) / ENG-061 OK: only `GameSummary` fields are read; `outcome` is the reached ending's outcome, which is visible (GamesView.vue:745, GamesView.vue:833-839).
- API-032 OK: the whole list is shown in the order received (newest first), with no client-side sorting or pagination (GamesView.vue:773).
- Section 0 OK: phase and outcome go through `PHASE_LABELS` / `OUTCOME_LABELS`, so no enum value reaches the screen (GamesView.vue:749-759).
- ENG-080 / ENG-081 OK: every game links to its page, finished or not, and unfinished games get a "Resume" link (GamesView.vue:824-829, GamesView.vue:854-859).
- ENG-082 / API-022 OK: "Play again" calls the same start request with the game's `caseId`, keyed by game id so only the clicked row says "Starting…" (GamesView.vue:846-853).
- ENG-083 / API-051 OK: `QUOTA_EXHAUSTED` shows its fixed text and a link to the plans (GamesView.vue:791-799).
- CASE-037 OK: games of a retired case can still be opened, and a replay of such a case gets `NOT_FOUND`, shown with its fixed text (GamesView.vue:791, GamesView.vue:824).
- API-052 OK: `caseTitle` and the labels are rendered with `{{ }}`, with no `v-html` (GamesView.vue:828-840).
- ENG-043 WARNING: `GameSummary` has no `blocked` field, so a blocked game is listed as "Investigation" or "Trial" with "Resume" and no "Play again"; the player has to go through the Cases page to start the new game that ENG-043 points to (GamesView.vue:846-859). This breaks no rule; it is a gap in the shape of 5.3.

### frontend/vite.config.ts

- No SPEC rule applies. Setting `TZ: 'UTC'` only affects the Vitest environment, so the date tests give the same result on every machine (vite.config.ts:14).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist on the branch.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
