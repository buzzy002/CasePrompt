Branch `feat/f12-admin-users-ui` compared with `origin/main...feat/f12-admin-users-ui`. I reviewed 10 files, `reviews/` excluded. The checkout at /tmp/claude-1000/s/997344141149/scratchpad/f12/ is clean, so nothing uncommitted was left out.

### frontend/src/App.spec.ts

- OPS-023 OK: the test checks that an administrator sees the `/admin` link and loses it at logout, and that a player or a signed-out visitor never sees it (App.spec.ts:41-61).
- Section 0 OK: the test names cite rule IDs, the test uses `vi.fn()`, and everything is in English (App.spec.ts:11, 41).

### frontend/src/App.vue

- OPS-023 OK: the Admin link is rendered only when `auth.isAdmin` is true, and the `requiresAdmin` route guard and the API still refuse players (App.vue:41).
- 0.1 OK: the link uses theme classes (`hover:text-kraft`) and hard-codes no colour or configuration value (App.vue:41).
- API-052 OK: there is no `v-html`, and the text is static (App.vue:41-43).

### frontend/src/components/admin/SimulatedFailureSwitch.spec.ts

- AI-063 / API-031 OK: the tests cover Off and the four kinds, the values sent (`null` and the enum), "Apply" as the only thing that sends, and the value shown after success and after failure (SimulatedFailureSwitch.spec.ts:63-171).
- API-051 OK: the tests check that failures show the fixed message, never the API `message` (SimulatedFailureSwitch.spec.ts:153-183).
- Section 0 OK: the test names cite rule IDs, the test uses `vi.fn()`, and everything is in English.

### frontend/src/components/admin/SimulatedFailureSwitch.vue

- API-031 / OPS-023 OK: the current value is read again from `auth.fetchMe()` (`UserView.simulatedFailure`), and no option is shown as chosen before it loads (SimulatedFailureSwitch.vue:38-47, 82).
- AI-063 OK: the five choices are Off plus the four `AiFailureKind` values, sent as capital enum values through `PUT /api/admin/simulated-failure`, with no user id. So only the caller's own value changes (SimulatedFailureSwitch.vue:14-20, 54).
- Section 0 OK: enum values stay in capitals in code and get English labels on screen (SimulatedFailureSwitch.vue:14-20).
- API-051 OK: the save error is shown with `messageFor(code)`, and the load error goes through `ErrorCard`, which also uses `messageFor` (SimulatedFailureSwitch.vue:75, 122).
- API-002 OK: a 401 goes through `auth.handleApiError`, which clears the session and redirects (SimulatedFailureSwitch.vue:57; `fetchMe` handles it itself, stores/auth.ts:107).
- API-052 OK: there is no `v-html`, and every text uses `{{ }}`.
- 0.1 OK: only theme colour classes are used (`text-stamp`, `accent-noir`), and no configuration constant is hard-coded.

### frontend/src/components/admin/UsersTable.spec.ts

- API-025 / API-055 OK: the tests use plan names that are not the defaults ("Trainee", "Inspector") and check that no enum value appears on screen (UsersTable.spec.ts:31-46, 104-113).
- API-030 / OPS-004 OK: the tests cover the PATCH of one row, disabling only that row, the rollback after a failure, and the update of the signed-in administrator's own plan (UsersTable.spec.ts:115-184).
- Section 0 OK: the test names cite rule IDs, the test uses `vi.fn()`, and everything is in English.

### frontend/src/components/admin/UsersTable.vue

- API-025 / API-055 OK: the plan names come from `api.plans()`, and the select shows `PlanView.name`, never the `FREE` / `PREMIUM` values (UsersTable.vue:16-18, 43-46).
- API-030 OK: the only change sent is `PATCH /api/users/:userId` with `{ plan }`, and roles are shown read-only (UsersTable.vue:62, 111).
- API-032 OK: the whole list is shown in the order received, without pagination (UsersTable.vue:43-48, 106).
- OPS-004 OK: the row and the signed-in administrator's store entry both take the plan the API returned (UsersTable.vue:63-65).
- Section 0 OK: role enum values are mapped to English labels and never shown raw (UsersTable.vue:26-29).
- API-051 OK: errors are shown with `messageFor(code)` and `ErrorCard`, never with the API `message` (UsersTable.vue:87, 126).
- API-002 OK: load and save errors go through `auth.handleApiError` (UsersTable.vue:51, 67).
- API-052 OK: emails, labels and dates are rendered with `{{ }}`, with no `v-html` (UsersTable.vue:109-130).
- 0.1 OK: there is no hard-coded colour (`border-noir`, `divide-noir/20` and `text-stamp` are theme classes) and no configuration constant.

### frontend/src/components/common/BaseSelect.spec.ts

- Section 0 OK: everything is in English and the test runs on Vitest. No rule requires tests for a generic component.

### frontend/src/components/common/BaseSelect.vue

- API-052 OK: option labels use `{{ }}`, with no `v-html` (BaseSelect.vue:113, 152).
- 0.1 OK: only theme colour classes are used (`bg-kraft`, `bg-kraft-dark`, `border-kraft-dark`, `border-noir`, `focus:border-stamp`, `text-noir`), and `currentColor` in the SVG is not a hard-coded colour (BaseSelect.vue:106, 135, 146).

### frontend/src/views/AdminView.spec.ts

- OPS-023 / API-030 / AI-063 OK: the tests mount the page on the mock API as administrator and check the default tab, the placeholder Costs tab, and that a plan change and a simulated failure still show after switching tabs (AdminView.spec.ts:36-76).

### frontend/src/views/AdminView.vue

- OPS-023 OK: the page shows the users with a plan control and the simulated-failure switch, and the route stays `requiresAdmin` (router/index.ts:65-69). The cost figures and the call log are step F13, so the "Costs" tab placeholder is in scope (AdminView.vue:53-56).
- API-052 OK: tab labels use `{{ }}`, with no `v-html` (AdminView.vue:40).
- 0.1 OK: only theme colour classes are used (`border-kraft`, `bg-kraft`, `text-noir`, `text-cream`) (AdminView.vue:25, 35-36).

### Repository-wide

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist on the branch.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
