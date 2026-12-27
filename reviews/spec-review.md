Branch feat/f13-admin-costs-ui compared as `origin/main...HEAD` (HEAD = feat/f13-admin-costs-ui), 10 files reviewed.

### frontend/src/App.vue

- 0.1 OK: the only change is a layout class for the admin route, and no configuration value is hard-coded (App.vue:55-58).

### frontend/src/components/admin/CallLog.spec.ts

- OPS-013 OK: the tests cover newest-first paging with `cursor`/`nextCursor`, null fields on failed calls, the deleted account and the empty log (CallLog.spec.ts:77-226).
- API-051 OK: the tests check that a failed page shows the fixed message for `INTERNAL_ERROR`, never the API's `message`, on the first page and on a later one (CallLog.spec.ts:177-218).

### frontend/src/components/admin/CallLog.vue

- OPS-013 OK: rows are appended page by page with `cursor: nextCursor`, "Load more" shows only while `nextCursor` is set, and the page size is left to the API default rather than hard-coded (CallLog.vue:46-60, 167-171).
- OPS-023 OK: the dashboard shows the call log (CallLog.vue:65-172).
- API-006 / DATA-008 OK: `costEur` and `costUsd` are shown as the strings received and are never parsed as floats (CallLog.vue:134-141).
- API-051 OK: the error text comes from `messageFor(errorCode)`, never from `message` (CallLog.vue:151-158).
- API-052 OK: every text is rendered with `{{ }}`, with no `v-html` (CallLog.vue:100-146).
- Section 0 (capitals for enum values) OK: phase and failure kinds are mapped to labels, so enum values never reach the screen (CallLog.vue:21-24, 116-118).
- 0.1 OK: no configuration constant is hard-coded, and the euro sign matches DATA-008 (amounts shown in euros) (CallLog.vue:137).

### frontend/src/components/admin/CostsPanel.spec.ts

- OPS-022 OK: the tests cover the totals, one row per day including days with zeros, per-player rows in the order received and the deleted-account row (CostsPanel.spec.ts:100-139).
- OPS-020 / API-051 OK: the tests cover the default range (empty `from`/`to`), the range typed by the user, and a refused range that shows the fixed `VALIDATION_FAILED` message (CostsPanel.spec.ts:141-185).
- API-055 OK: the test uses a non-default plan name from the API and checks that `PREMIUM` never appears (CostsPanel.spec.ts:83-92, 124-132).

### frontend/src/components/admin/CostsPanel.vue

- OPS-020 OK: empty `from`/`to` are left out so the API applies its defaults, and the range is validated by the API, not duplicated in the front end (CostsPanel.vue:14-16, 53-57).
- OPS-021 OK: the page says that simulated failures are not counted, and the figures shown are the API's (CostsPanel.vue:114-117).
- OPS-022 / OPS-023 OK: `totals`, `perDay` and `perPlayer` are shown with every field of OPS-022, and deleted accounts are labelled (CostsPanel.vue:26-38, 157-176, 211-225).
- API-025 / API-055 OK: plan names come from `api.plans()`, with a dash for the null plan of deleted accounts, and nothing is hard-coded (CostsPanel.vue:44-47, 54-58).
- API-006 / DATA-008 OK: euro amounts are shown as the strings received (CostsPanel.vue:36, 174, 223).
- API-051 OK: the error text comes from `messageFor(errorCode)` (CostsPanel.vue:104-111).
- API-052 OK: every text is rendered with `{{ }}`, with no `v-html` (CostsPanel.vue:96-226).
- 0.1 OK: no configuration constant is hard-coded (CostsPanel.vue:1-233).

### frontend/src/components/admin/SimulatedFailureSwitch.vue

- API-031 / OPS-023 OK: the options now come from the shared `FAILURE_LABELS`, and the current value is still read back from `auth.fetchMe()` (`UserView.simulatedFailure`) (SimulatedFailureSwitch.vue:15-21, 38-48).
- API-051 OK: the save error text comes from `messageFor(saveError)` (SimulatedFailureSwitch.vue:117-124).

### frontend/src/components/admin/UsersTable.vue

- API-025 / API-055 OK: the change is layout only (sticky header, scroll container), and plan names still come from `api.plans()` (UsersTable.vue:43-47, 89-113).
- API-052 OK: every text is rendered with `{{ }}` (UsersTable.vue:115-141).

### frontend/src/components/admin/failures.ts

- Section 0 (capitals for enum values) OK: it maps every `AiFailureKind` (DATA-002 enum) to an English label, so enum values never appear on screen (failures.ts:5-10).

### frontend/src/views/AdminView.spec.ts

- OPS-023 OK: the tests check that the Costs and Call log tabs show their panels and that the users table is hidden on the Costs tab (AdminView.spec.ts:44-69).

### frontend/src/views/AdminView.vue

- OPS-023 OK: the dashboard has tabs for users with the plan control and the simulated failure switch, cost figures and the call log, and the admin route guard keeps players out (AdminView.vue:9-16, 49-62).
- 0.1 OK: no configuration value is hard-coded (AdminView.vue:1-64).

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist (OK).

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
