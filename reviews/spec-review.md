Compared: feat/f3-mocks against `origin/main...HEAD`, 6 files reviewed (repository /home/lenovo/Bureau/CasePrompt). No uncommitted changes.

- OPS-038 OK: both `scripts/review.mjs` and `.github/workflows/spec-review.yml` exist.

### frontend/.env.example

- SEC-004 OK: the file holds only `VITE_USE_MOCK`, with a comment, and no secret or production value; `.env.local` is covered by the `*.local` rule in `frontend/.gitignore` (.env.example:1-4).
- 0.1 OK: no configuration constant of 0.1 is set here (.env.example:4).

### frontend/src/api/endpoints.ts

- API-001 OK: every path is relative to the `/api` prefix that `request()` adds in client.ts:98, and `imageUrl` builds `/api/images/<file>` (endpoints.ts:133-135).
- 5.4 routes OK: every player route has the method, path and body of the table (`/auth/*`, `/plans`, `/checkout/discount`, `/checkout`, `/cases`, `/cases/:caseId`, `/games`, `/games/:gameId`, both turn routes and `/resolution`) (endpoints.ts:157-190).
- ENG-000 OK: the two turn calls send only `{ text }`, with the game id in the URL (endpoints.ts:180-187).
- ENG-015 / API-024 OK: `goToTrial` sends a POST with no body, which API-003 accepts (endpoints.ts:189-190).
- API-026 OK: the `plan` parameter of both checkout calls is typed `'PREMIUM'` only, and the body is `{ plan, discountCode }` (endpoints.ts:99-103, 166-172).
- 5.5 routes OK: the administrator calls match the table (`GET /users`, `PATCH /users/:userId { plan }`, `GET /admin/costs?from&to`, `GET /admin/calls?limit&cursor`, `PUT /admin/simulated-failure { kind }`) (endpoints.ts:192-210).
- 5.5 / OPS-013 / OPS-022 shapes OK: `AdminUserRow`, `CallRow`, `CallsPage`, `CostsReport` and `LoginResult` match the specified fields one for one (endpoints.ts:24-86).
- API-006 OK: money (`costEur`, `costUsd`) and dates are typed as strings (endpoints.ts:29, 38, 61, 68-69).
- API-041 OK: image URLs are built from the file name only; the API checks the name against the pattern (endpoints.ts:133-135).
- 0.1 OK: no configuration value is hard-coded.
- Conventions OK: everything is in English, relative imports end in `.js`, and the formatting follows the Prettier config (80 columns, single quotes, trailing commas).

### frontend/src/api/index.ts

- 0.1 / security OK: the mock is chosen only when `import.meta.env.DEV` is true and `VITE_USE_MOCK === 'true'`, so a production build always uses `realApi` and contains no mock code (index.ts:20-23); this matches the build facts given (the dynamic import is removed by `vite build`).
- Conventions OK: English comments, `.js` imports.

### frontend/src/api/mock/data.ts

- AI-061 OK: the default narrations match the fake provider's exact texts (data.ts:35-37).
- ENG-071 / CASE-027 OK: the endings are sorted by ascending code, and `convicted` has no requirement, so the trial can always end (data.ts:121-140).
- API-006 / DATA-022 / OPS-013 OK: the call fixtures have 8-decimal money strings, `costEur = costUsd × 0.86` checks out on every row, tokens and costs are null on failed and simulated rows, and the rows are newest first (data.ts:209-296).
- OPS-022 OK: the cost fixture adds up (calls 20 = 12+0+8 = 15+4+1, cost 0.0075 both ways), and deleted accounts are grouped into one entry with nulls (data.ts:145-206).
- 0.1 / API-025 / API-057 OK: screens get the values through `plans()` and `GameView.playerTextMax`, not from these constants, and the mock never reaches a production build.
- 0.1 WARNING: the mock copies the 0.1 defaults as literals (`MOCK_PLAYER_TEXT_MAX = 500`, `MOCK_RESOLUTION_TURN_LIMIT = 5`, plan names, quotas, price, currency, a discount code), and nothing (no lint rule or import boundary) stops a screen from importing them; the spec does not mention mocks, so a short clarifying note in 0.1 would remove the doubt (data.ts:17-24, 77-93).
- ENG-061 WARNING: the header says the mock "never holds more than SPEC 5.3 lets the player see", but `MOCK_ENDINGS` holds `requiresItems` and every ending text; no response leaks them (only the reached ending is returned), so the comment is inaccurate rather than a breach (data.ts:2, 117-140).
- API-005 WARNING: the mock's user and game ids (`mock-user-player`, `mock-user-admin`, `mock-user-N`, `mock-game-N`) are not UUIDs as real ids are (DATA-003), so a screen that checks the id format would behave differently on the mock (data.ts:54, data.ts:64, endpoints.mock.ts:284, endpoints.mock.ts:373).

### frontend/src/api/mock/endpoints.mock.ts

- 1.3 order OK: turns check authentication, then the text (step 3), then ownership (step 4), then finished/wrong phase (step 6), and only then the simulated failure, which stands in for the model call (endpoints.mock.ts:406-414, 447-454).
- ENG-010 OK: a new game starts in `INVESTIGATION` with `actionsLeft = actionLimit`, the resolution limit, an empty evidence file and history, and `ending` null (endpoints.mock.ts:372-385).
- ENG-011 / ENG-054 OK: the investigation moves to `RESOLUTION` when `actionsLeft` reaches 0, or through `goToTrial` (endpoints.mock.ts:441-443, 485).
- ENG-012 / ENG-076 OK: the game finishes only inside a resolution turn that has an ending; that turn decrements `resolutionTurnsLeft`, stores the turn, then sets `ending`, `FINISHED` and `finishedAt` (endpoints.mock.ts:460-475).
- ENG-013 / ENG-014 OK: `GAME_FINISHED` is checked before `WRONG_PHASE`, both with 409, before any change (endpoints.mock.ts:161-172).
- ENG-015 / API-024 OK: early resolution runs the same checks, stores no turn, leaves `actionsLeft` unchanged, and is not affected by a simulated failure (endpoints.mock.ts:481-487).
- ENG-020 OK: someone else's game gives the same 404 `NOT_FOUND` as an unknown one (endpoints.mock.ts:125-132).
- ENG-021 OK: the text is trimmed, counted with `[...trimmed].length`, must be 1 to the limit, and is stored trimmed (endpoints.mock.ts:136-148).
- ENG-021 WARNING: the mock skips the `<player>`-tag cleaning, so a text made only of `<player>` tags is accepted where the API answers 400 (endpoints.mock.ts:136-148).
- ENG-040 OK: every failure is thrown before any change to the game (endpoints.mock.ts:414-417, 454-457).
- ENG-050 / ENG-052 / ENG-053 / ENG-055 / ENG-090 OK: only new items appear in `itemsGained`, every successful turn decrements `actionsLeft`, turn numbers run across both phases, and items are listed in the order they were gained (endpoints.mock.ts:419-440, 175-192).
- ENG-071 / ENG-072 / ENG-074 / AI-061 OK: on the final turn (`resolutionTurnsLeft === 1`) the mock picks the first reachable ending by ascending code, otherwise `ending` stays null (endpoints.mock.ts:213-222, 460-475).
- AI-063 / 3.4 OK: the simulated failure is the caller's own and applies only to their own games (which is all `findGame` returns), with the 504/503/503/502 statuses and codes of 3.4 (endpoints.mock.ts:59-64, 152-158).
- API-002 / API-007 OK: signed-in routes give 401 `UNAUTHENTICATED` when nobody is signed in; administrator routes give 403 `FORBIDDEN` before their own checks; `plans`, `register` and `login` are public (endpoints.mock.ts:100-115, 525-536).
- API-010 / API-011 OK: every error is an `ApiError` with a status, a code from the API-011 list and an English developer message, and `details` only on `VALIDATION_FAILED` (endpoints.mock.ts:66-73).
- API-004 / ENG-061 OK: every answer is a fresh object or a JSON clone limited to the shapes of 5.3 (endpoints.mock.ts:54-56, 117-120, 194-210, 224-234).
- API-020 OK: the email is trimmed and lowercased, then checked to be at most 254 code points; the password is not trimmed and must be 8 to 128 code points; an unknown email and a wrong password give the same 401 (endpoints.mock.ts:254-306).
- API-021 / DATA-006 OK: deleting the account asks for the password, deletes the user's games and signs the user out (endpoints.mock.ts:314-323).
- API-022 OK: an unknown case gives `NOT_FOUND` before any game is created (endpoints.mock.ts:365-370).
- ENG-083 WARNING: the mock never enforces the quota, so the `QUOTA_EXHAUSTED` path cannot be exercised on it (endpoints.mock.ts:364-365).
- API-023 WARNING: the mock never returns `TURN_IN_PROGRESS`, `GAME_BLOCKED` or `TOO_MANY_REQUESTS`, so screens cannot exercise those error paths (or double-submits) on it (endpoints.mock.ts:406-477).
- API-026 / OPS-006 OK: `ALREADY_ON_PLAN` is checked before the code; the code is compared trimmed and ignoring case; an empty code gives `INVALID_DISCOUNT_CODE`; the quote changes nothing (endpoints.mock.ts:239-249, 330-347).
- API-026 WARNING: a discount code longer than 50 characters gives `INVALID_DISCOUNT_CODE` on the mock instead of the API's `VALIDATION_FAILED` (endpoints.mock.ts:244-247).
- API-030 / API-031 / DATA-023 OK: `patchUser` changes only the plan, and only an administrator can set a simulated failure, only their own (endpoints.mock.ts:495-514).
- OPS-013 OK: limit 1 to 100 (default 50), cursor = id of the last row of the previous page, an unknown cursor gives 400 `VALIDATION_FAILED`, and `nextCursor` is null on the last page (endpoints.mock.ts:525-554).
- OPS-020 WARNING: the mock ignores `from` and `to`, so a reversed or longer-than-366-day range is not refused as the API does (endpoints.mock.ts:516-521).

### frontend/src/api/mock/endpoints.mock.spec.ts

- Conventions OK: Vitest (`vi`), `.js` imports, English, and tests named after the rules they check (ENG-011 to ENG-021, ENG-040, ENG-050, AI-063, API-002 to API-031, OPS-006, OPS-013, OPS-022).
- Test scope OK: none of the rules that require a test (ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024, OPS-003) applies to a front-end mock, so no MISSING TEST.
- Conventions WARNING: two tests are named after the step (`F3: waits 300 ms by default`, `F3: never lets a screen change its state…`) rather than a rule ID; they check mock behaviour that no rule covers, so a neutral name without a rule ID, or a short comment, would be clearer (endpoints.mock.spec.ts:515, endpoints.mock.spec.ts:530).

```json
{"blockers": 0, "missingTests": 0, "warnings": 9, "verdict": "PASS"}
```