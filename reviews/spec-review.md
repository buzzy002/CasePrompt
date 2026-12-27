The review passes: no blockers, no missing tests and one warning. The warning is that the Costs tab is still a placeholder until F13.

Branch `feat/f12-admin-users-ui` compared as `origin/main...HEAD`, 8 files reviewed.

The `.gitignore` change is uncommitted and is not part of this review.

### frontend/src/App.spec.ts

- OPS-023 OK: checks that an administrator sees the `/admin` link until they log out, and that a player and a signed-out visitor never see it (App.spec.ts:41-57).
- Section 0 OK: test names and texts are in English, and enum values are in capitals (App.spec.ts:20-21).

### frontend/src/App.vue

- OPS-023 OK: the Admin link is shown only when `auth.isAdmin` is true, which reads the role of the loaded `UserView`; the existing `requiresAdmin` route guard (router/index.ts:84-99) and the API still refuse players (App.vue:48).
- API-052 OK: the only player data rendered is the email, through `{{ }}`; there is no `v-html` (App.vue:52-54).
- 0.1 OK: no configuration value is hard-coded (App.vue:42-66).

### frontend/src/components/admin/SimulatedFailureSwitch.spec.ts

- AI-063 / API-031 OK: covers Off plus the four kinds, the PUT body for each one (`null` for Off), the value reloaded from `me()` and not from the cached store, the value returned by the API after a change, and the help text (SimulatedFailureSwitch.spec.ts:58-129).
- API-051 OK: covers a failed save and a failed load showing the fixed message and never the API's `message` (SimulatedFailureSwitch.spec.ts:131-161).

### frontend/src/components/admin/SimulatedFailureSwitch.vue

- API-031 OK: the switch changes only the caller's own value through `PUT /api/admin/simulated-failure`, and reads the current value back from `GET /api/auth/me` (`UserView.simulatedFailure`) on mount (SimulatedFailureSwitch.vue:34-37, 50).
- OPS-023 OK: shows the current value from `UserView.simulatedFailure`, and shows no option as chosen until that value is known (SimulatedFailureSwitch.vue:22, 29-31, 76).
- AI-063 OK: offers exactly the four failure kinds plus Off, and says it applies only to the administrator's own games (SimulatedFailureSwitch.vue:13-19, 113-115).
- API-051 / AI-052 OK: errors are shown through `messageFor(code)` or `ErrorCard`, never through the API's `message` (SimulatedFailureSwitch.vue:69, 109).
- API-010 / API-011 OK: only `ErrorCode` values are used, and anything that is not an `ApiError` counts as `INTERNAL_ERROR` through `errorCodeOf` (SimulatedFailureSwitch.vue:41, 54).
- API-002 OK: on `UNAUTHENTICATED` the session is cleared through the store, both on load (`fetchMe`) and on save (`handleApiError`) (SimulatedFailureSwitch.vue:36, 53).
- Section 0 OK: on-screen labels are English words, and the enum values (`CREDIT_EXHAUSTED`, …) are not displayed (SimulatedFailureSwitch.vue:13-19).
- 0.1 OK: only theme classes are used (`text-stamp`, `accent-noir`), all defined in style.css (SimulatedFailureSwitch.vue:96, 107).

### frontend/src/components/admin/UsersTable.spec.ts

- API-030 / API-032 / OPS-023 OK: covers the whole list in the order received, a change of one user's plan, only the saved row being disabled, the plan the API returned, and the signed-in administrator's own row (UsersTable.spec.ts:79-175).
- API-025 / API-055 OK: uses plan names other than the defaults, so the test proves the names come from `GET /api/plans`, and checks that no enum value is on screen (UsersTable.spec.ts:30-46, 95-103).
- API-051 OK: covers a failed save and a failed load showing the fixed message, never the developer text (UsersTable.spec.ts:132-187).

### frontend/src/components/admin/UsersTable.vue

- API-030 OK: the table changes the plan only, through `PATCH /api/users/:userId` with `{ plan }`; the role is shown read-only, through a label (UsersTable.vue:53-72, 102).
- API-032 OK: the whole list from `GET /api/users` is shown, without pagination (UsersTable.vue:39-44).
- API-025 / API-055 OK: the plan names in the select come from `GET /api/plans`, and the `FREE` / `PREMIUM` values are never displayed (UsersTable.vue:111-117).
- OPS-004 OK: the row shows the plan the API returned, and the signed-in administrator's own plan in the store is updated at once (UsersTable.vue:59-61).
- OPS-023 OK: lists the users with their plan and a control to change it (UsersTable.vue:87-133).
- API-051 / API-011 OK: errors are shown through `messageFor(code)` or `ErrorCard` only (UsersTable.vue:78, 125).
- API-002 OK: `UNAUTHENTICATED` is passed to `auth.handleApiError` on load and on save (UsersTable.vue:47, 63).
- API-052 OK: the email and the plan names are rendered with `{{ }}`; there is no `v-html` (UsersTable.vue:100, 116).
- Section 0 OK: role labels are in English, and the enum values never appear on screen (UsersTable.vue:22-25).
- 0.1 OK: no configuration value is hard-coded, and only theme classes are used (UsersTable.vue:89-123).

### frontend/src/views/AdminView.spec.ts

- OPS-023 OK: checks that the dashboard opens on the users and the simulated failure, that the Costs tab exists, and that the changes are still there after switching tabs; it runs against the in-memory mock API (AdminView.spec.ts:34-82).

### frontend/src/views/AdminView.vue

- OPS-023 OK: the dashboard is reachable only for an `ADMINISTRATOR`, because the existing route has `requiresAdmin` (router/index.ts:64-69); it shows the users with a plan control and the simulated-failure switch (AdminView.vue:63-69).
- OPS-023 WARNING: the Costs tab is a placeholder ("Nothing here yet.") without the cost figures of OPS-022 or the call log of OPS-013; the dashboard is incomplete until F13 adds them (AdminView.vue:71-74).
- Section 0 / 0.1 OK: the text is in English, no configuration value is hard-coded, and only theme classes are used (AdminView.vue:28-55).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
