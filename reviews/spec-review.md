Compared feat/f10-account-ui against `origin/main...HEAD` (HEAD = "F10: test the account page (API-021, PRIV-003, API-051, API-055)"). I reviewed 5 files. The uncommitted change to `.gitignore` is not part of this review.

### frontend/src/App.vue

- API-052 OK: the header has no `v-html`; every text is static or rendered through the `UserMenu` component with `{{ }}` (App.vue:38-44).
- OPS-023 OK: the top bar shows no admin dashboard entry to players, and `/admin` stays behind `requiresAdmin` in the router guard (App.vue:38-44, router/index.ts:64-69).
- PRIV-003 OK: a signed-in player reaches the account page (and so the deletion) from the top bar through `UserMenu`, which replaces the old email span and Logout button (App.vue:40).
- 0.1 OK: no configuration value is hard-coded in the header.

### frontend/src/components/UserMenu.spec.ts

- PRIV-003 OK: the tests check that the email opens a menu with Profile, My games and Logout, that Profile leads to `/account`, and that the menu still works while the user is not loaded (UserMenu.spec.ts:51-67, 112-122).
- API-051 OK: the error text from the API (`message`) is never asserted as shown; the menu falls back to "Profile" when the user cannot be loaded (UserMenu.spec.ts:112-118).
- Section 0 OK: test names and texts are in English, and enum values are in capitals (`PLAYER`, `FREE`).

### frontend/src/components/UserMenu.vue

- API-052 OK: the email is rendered with `{{ auth.user?.email ?? 'Profile' }}`, never with `v-html` (UserMenu.vue:66).
- PRIV-003 OK: the menu always offers "Profile" (`/account`), where the account can be deleted (UserMenu.vue:87-95).
- OPS-023 OK: the menu has no admin entry, so the dashboard is not exposed to players (UserMenu.vue:82-114).
- 0.1 OK: no configuration value is hard-coded; colours come only from theme variables (`bg-kraft`, `border-kraft-dark`, `text-noir`, `border-noir/20`) defined in style.css (UserMenu.vue:85).
- Section 0 OK: every interface text is in English ("Profile", "My games", "Logout").
- DESIGN WARNING: docs/DESIGN.md does not describe a drop-down user menu (sections 5 and 8 only cover a top bar that wraps); as announced, this is left for a separate Design PR (UserMenu.vue:82).

### frontend/src/views/AccountView.spec.ts

- API-055 OK: the test uses plan names other than the defaults ("Beginner", "Inspector"), and checks that the name comes from `GET /api/plans` and that `FREE` / `PREMIUM` never appear (AccountView.spec.ts:20-35, 84-91).
- API-021 OK: the tests check that deletion sends the password as typed, spaces included, exactly once, then logs out and goes to `/`; a double click sends one request (AccountView.spec.ts:46, 112-139).
- PRIV-003 OK: the tests check that nothing is sent before the confirmation, that "Keep my account" cancels, and that deletion stays possible when the plans cannot be loaded (AccountView.spec.ts:93-110, 174-187).
- API-051 OK: the tests check that the message shown is `messageFor(code)` and never the API's `message` (AccountView.spec.ts:141-160).
- SEC-006 OK: the test checks that an `UNAUTHENTICATED` answer during deletion clears the session, so the player logs in again (AccountView.spec.ts:162-172).

### frontend/src/views/AccountView.vue

- API-021 OK: deletion asks for the password again, sends `DELETE /api/auth/me` with `{ password }` through `api.deleteMe`, and a second click is ignored while a deletion runs (AccountView.vue:51-56, endpoints.ts:163).
- PRIV-003 OK: the page says games and typed texts are deleted at once, asks for confirmation in place, and on success clears the session and leaves (AccountView.vue:99-102, 115-135, 65-66).
- Section 0 OK: the password is never trimmed (checked with `=== ''` and sent as typed), no length is counted with `.length`, and all texts are in English (AccountView.vue:44, 56).
- API-051 OK: both error paragraphs show `messageFor(code)` from `errorCodeOf(error)`, never the API's `message` (AccountView.vue:36, 58, 77-79, 111-113).
- API-052 OK: the email, plan name and error texts are rendered with `{{ }}`; the file has no `v-html` (AccountView.vue:83, 87, 78, 112).
- API-055 / API-025 OK: the plan name comes from `GET /api/plans`, matched on `auth.user.plan`; the enum value is never shown, and the row is hidden when no name matches (AccountView.vue:26-28, 85-88).
- SEC-006 OK: an `UNAUTHENTICATED` answer, at load or during deletion, goes through `auth.handleApiError`, which clears the session and sends the player to `/login` (AccountView.vue:33, 62; stores/auth.ts:55-62).
- 0.1 OK: no configuration value is hard-coded; colours are theme variables only, and `text-stamp` is used only on paper, as DESIGN.md asks (AccountView.vue:77, 98, 111).
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
