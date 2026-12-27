Branch feat/f13-admin-costs-ui compared with origin/feat/f12-admin-users-ui...HEAD, 10 files reviewed (`reviews/` left out). The uncommitted change to `.gitignore` is not part of the review.

### frontend/src/App.vue

- 0.1 OK: the only change adds layout classes for the `admin` route, with no configuration value hard-coded (App.vue:72-76).
- DESIGN colours OK: no colour literal was added, only theme classes (App.vue:72).

### frontend/src/components/admin/CallLog.spec.ts

- OPS-013 OK: the tests cover the row fields, null tokens and costs on failure, the deleted account (`userEmail` null), cursor paging with `nextCursor`, and the button disabled while loading (CallLog.spec.ts:77-206).
- API-051 OK: the tests check that the fixed message is shown and not the API's `message` (CallLog.spec.ts:177-198).
- AI-063 OK: the tests check that only simulated rows carry the badge (CallLog.spec.ts:126-137).

### frontend/src/components/admin/CallLog.vue

- OPS-013 OK: it shows every field of the row shape except `id` and `gameId`, and pages with `cursor` = previous `nextCursor`, adding rows newest first until `nextCursor` is null (CallLog.vue:46-60, 96-142).
- API-006 / DATA-008 OK: `costEur` and `costUsd` are shown as the strings received, never parsed into floats, and dates are shown in UTC (CallLog.vue:27-38, 131-137).
- API-051 OK: the error text comes from `messageFor(errorCode)`, never from the API's `message` (CallLog.vue:148-154).
- API-052 OK: everything is rendered with `{{ }}` and there is no `v-html` (CallLog.vue:96-142).
- Section 0 (enum values never on screen) OK: phase and failure kind go through `PHASE_LABELS` and `FAILURE_LABELS` (CallLog.vue:21-24, 106, 112-114).
- 0.1 OK: no configuration constant is hard-coded; the page size is left to the API default (CallLog.vue:50).
- AI-051 OK: the component only shows the OPS-013 fields, with no prompt or model answer (CallLog.vue:96-142).
- DESIGN colours OK: only theme classes are used (`bg-paper`, `text-stamp`, `bg-kraft`, `border-noir`) (CallLog.vue:82, 112, 121).
- OPS-023 WARNING: if the first page fails, the component shows only the error with no retry button, because `rows` and `nextCursor` are both null, so the administrator has to switch tabs to reload (CallLog.vue:156-163).

### frontend/src/components/admin/CostsPanel.spec.ts

- OPS-022 OK: the tests cover the totals, per-day entries with zero days included (shown newest first), per-player order with the deleted-account entry, and the empty per-player case (CostsPanel.spec.ts:100-139).
- OPS-020 OK: the tests check the default range (empty `from` and `to`), the range typed by the user, and a refused range (CostsPanel.spec.ts:141-185).
- API-055 / API-025 OK: the test uses a plan name that is not the default and checks that the enum value never appears (CostsPanel.spec.ts:83-92, 124-132).

### frontend/src/components/admin/CostsPanel.vue

- OPS-022 OK: it shows `totals`, `perDay` and `perPlayer` with all their fields; `perPlayer` keeps the API's order and deleted accounts show as "Deleted account" (CostsPanel.vue:26-38, 153-170, 201-215).
- OPS-020 OK: empty `from` and `to` fall back to the API defaults, and the range check is left to the API (CostsPanel.vue:14-16, 53-57).
- API-006 / DATA-008 OK: amounts are shown as the strings received, in euros only (CostsPanel.vue:36, 169, 213).
- API-025 / API-055 OK: plan names come from `api.plans()`, never from the `Plan` enum (CostsPanel.vue:44-47, 54-58).
- API-051 OK: the error text is chosen from `code` with `messageFor` (CostsPanel.vue:105-111).
- API-052 OK: there is no `v-html` (CostsPanel.vue:72-223).
- 0.1 OK: no configuration constant is hard-coded; the "€" is the fixed unit of DATA-008, not `PLAN_CURRENCY` (CostsPanel.vue:36).
- DESIGN colours OK: only theme classes are used (CostsPanel.vue:143-152).
- OPS-023 WARNING: the cost figures and the plans are fetched together with `Promise.all`, so a failed `GET /api/plans` hides the cost figures as well (CostsPanel.vue:54-57).

### frontend/src/components/admin/SimulatedFailureSwitch.vue

- API-031 / AI-063 OK: the options are now built from the shared `FAILURE_LABELS`, so the four kinds plus "Off" are unchanged (SimulatedFailureSwitch.vue:14-20).
- Section 0 (enum values in capitals, never on screen) OK: the kinds stay `TIMEOUT`, `UNAVAILABLE`, `CREDIT_EXHAUSTED`, `UNUSABLE`, and only the labels are shown (SimulatedFailureSwitch.vue:14-20).

### frontend/src/components/admin/UsersTable.vue

- OPS-023 OK: only layout changed (scrolling container, sticky header with `bg-paper`); the plan control and the data are untouched (UsersTable.vue:80-93).
- DESIGN colours OK: only the theme class `bg-paper` was added (UsersTable.vue:93).

### frontend/src/components/admin/failures.ts

- Section 0 (capital enum values, English) OK: it maps the four `AiFailureKind` values to English labels (failures.ts:5-10).

### frontend/src/views/AdminView.spec.ts

- OPS-023 OK: the tests check that the Costs and Call log tabs show their panels, and that the arrow keys go round the three tabs (AdminView.spec.ts:42-81).

### frontend/src/views/AdminView.vue

- OPS-023 OK: the dashboard now holds the users with the plan control, the simulated-failure switch, the cost figures and the call log (AdminView.vue:9-13, 74-85).
- DESIGN colours OK: only theme classes are used (AdminView.vue:36, 57-59).
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
