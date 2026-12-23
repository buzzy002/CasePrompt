Branch feat/a6-admin-costs compared as `origin/main...feat/a6-admin-costs` (reviews/ left out), 9 files reviewed. I read the files from the worktree /tmp/claude-1000/s/965798164915/scratchpad/a6. I could not run `git status` there, because `git -C` is not allowed, so uncommitted changes in the worktree were not checked. The `M .gitignore` in /home/lenovo/Bureau/CasePrompt belongs to another branch and is not part of this review.

### api/src/admin/admin-calls.service.ts

- OPS-013 OK: rows are ordered by `createdAt` desc then `id` desc, the service reads `limit + 1` rows, the cursor resumes strictly after the cursor row (equal `createdAt` falls back to `id`), `nextCursor` is the last row's id or null, and an unknown cursor gives 400 `VALIDATION_FAILED` (admin-calls.service.ts:83-114).
- OPS-013 OK: `CallView` holds exactly the 15 documented fields, `userEmail` is null for a deleted account (`row.user?.email ?? null`) (admin-calls.service.ts:9-25, 58).
- API-004 OK: a `select` limited to the needed columns plus an explicit mapping through `toCallView`, so no Prisma object is returned (admin-calls.service.ts:33-72).
- Section 5.5 / AI-051 OK: of the user only the email is read, with no `passwordHash`, prompt or answer (admin-calls.service.ts:32-36).
- API-006 / DATA-008 OK: `createdAt` is written with `toISOString()`, and `costUsd` and `costEur` are Decimal strings with 8 decimals (admin-calls.service.ts:57, 64-65).
- API-010 / API-011 OK: the unknown cursor error is built with `validationException`, code `VALIDATION_FAILED`, with details (admin-calls.service.ts:104-106).

### api/src/admin/admin-costs.controller.ts

- SEC-007 OK: the controller declares `@Can(AdminPolicy, 'administer')`, so only an `ADMINISTRATOR` passes (admin-costs.controller.ts:14).
- API-007 OK: the authorization guard runs before the global query validation pipe, so the order is 401, then 403, then 400 (admin-costs.controller.ts:14, 25, 33).
- API-003 OK: both queries are validated by strict Zod schemas through `@Query({ schema })` before the handler runs (admin-costs.controller.ts:25, 33).
- API-012 OK: no `@RateLimit` group is set, which matches "every other route: no limit" (admin-costs.controller.ts:23-36).
- API-001 OK: the routes are `GET /api/admin/costs` and `GET /api/admin/calls`, as in 5.5 (admin-costs.controller.ts:15, 23, 31).

### api/src/admin/admin-costs.service.ts

- OPS-021 OK: both the per-day SQL and the per-player groupBy leave out `simulated` calls and keep failed real calls (admin-costs.service.ts:130, 159).
- OPS-022 OK: `totals` and `perDay` come from one per-day aggregation, empty days are zero-filled, `calls` includes failures, and `failedCalls` counts `NOT "success"` (admin-costs.service.ts:75-84, 123-133).
- OPS-022 OK: `perPlayer` is grouped by `userId`, so deleted accounts form one entry with `userId`, `email` and `plan` null and `gamesStarted` 0; it is sorted most expensive first, and `gamesStarted` counts games started in the range (admin-costs.service.ts:157-198).
- OPS-022 OK: a null `costEur` counts as 0, through `coalesce(sum(...), 0)` in SQL and `_sum.costEur ?? 0` in the groupBy (admin-costs.service.ts:128, 183).
- OPS-020 OK: the timestamp column holds UTC with no time zone, so `>= from::date` and `< to::date + 1` cover whole UTC days with both ends included; the groupBy uses the same first and last millisecond (admin-costs.service.ts:131-132, 159).
- DATA-008 / API-006 OK: sums stay exact (PostgreSQL numeric to text, then `Prisma.Decimal`), and every amount is a euro string with 8 decimals; `costUsd` is never shown here (admin-costs.service.ts:128, 142, 70, 197).
- API-004 OK: raw rows and groupBy results are mapped explicitly to `CostsView` (admin-costs.service.ts:134-145, 191-198).
- Section 5.5 OK: of the user only `id`, `email` and `plan` are read (admin-costs.service.ts:166).
- OPS-022 WARNING: the figures are read in an interactive transaction with Prisma's default 5-second timeout, so a 366-day range over a large `AiCall` table could fail as 500 `INTERNAL_ERROR` (admin-costs.service.ts:94-100).

### api/src/admin/admin-costs.spec.ts

- OPS-020 OK: the tests cover the default range, the default `to` and `from`, a one-day range, `to` before `from` (also with the default `to`), and the 366/367-day limit (admin-costs.spec.ts:18-62).
- API-003 / OPS-013 OK: the tests cover malformed days, unknown or repeated parameters, `limit` bounds and default, and a malformed cursor (admin-costs.spec.ts:64-101).
- DATA-008 / OPS-022 OK: a test checks that empty days are zeros and that Decimal totals are exact (admin-costs.spec.ts:112-135).

### api/src/admin/admin.module.ts

- No rule applies: the change only registers the new controller and the two new services (admin.module.ts:10-11).

### api/src/admin/admin.schemas.ts

- API-003 OK: `costsQuerySchema` and `callsQuerySchema` are `z.strictObject`, so unknown parameters are refused, and repeated ones arrive as arrays and fail `z.string()` (admin.schemas.ts:36-39, 43-54).
- API-006 OK: a day must be `YYYY-MM-DD` and exist in the calendar, with year 0 refused (admin.schemas.ts:22-33).
- OPS-013 OK: `limit` is a whole number from 1 to 100 with default 50, and `cursor` must be a UUID, otherwise 400 (admin.schemas.ts:44-53).
- Section 0 OK: no length check is involved, and no enum value is lowercased (admin.schemas.ts:22-54).

### api/src/admin/cost-range.ts

- OPS-020 OK: `to` defaults to today in UTC and `from` to `to` minus 29 days; `to` before `from`, or more than 366 days counting both ends, throws 400 `VALIDATION_FAILED` (cost-range.ts:35-56).
- Section 0.1 OK: `DEFAULT_DAYS_BEFORE` (29) and `MAX_DAYS` (366) are fixed values of OPS-020, not tunable constants of 0.1 (cost-range.ts:7, 10).
- API-010 / API-011 OK: errors come from `validationException`, with details (cost-range.ts:45-55).
- OPS-020 WARNING: when `to` is in the first 29 days of year 1, `from` is silently set to `0001-01-01` instead of being `to` minus 29 days, so the range is shorter than 30 days; OPS-020 says nothing about this case (cost-range.ts:40).

### api/src/admin/user-id.pipe.ts

- API-005 OK: the change only exports the existing `UUID` pattern, so a malformed `:userId` still gives 404 `NOT_FOUND` (user-id.pipe.ts:5-21).

### api/test/admin-costs.e2e-spec.ts

- Section 5.5 / API-007 OK: the tests check 401 without a token and 403 for a player, before the query is read (admin-costs.e2e-spec.ts:124-133).
- OPS-020 to OPS-022 / DATA-008 OK: the tests run against a real database and cover day bounds, empty days, failed calls counted, simulated calls left out, exact sums, per-player order, games in the range, and grouped deleted accounts (admin-costs.e2e-spec.ts:137-323).
- OPS-013 / AI-051 OK: the tests check the exact row fields, the newest-first order, paging across equal `createdAt`, a null `nextCursor` on a full last page, and 400 for bad cursors, limits and parameters (admin-costs.e2e-spec.ts:327-457).
- OPS-013 WARNING: the "last page" test assumes no other test ever writes calls older than 1979 in the shared `AiCall` table, which could make it flaky (admin-costs.e2e-spec.ts:429-444).

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

No rule that requires a test (ENG-001 to ENG-007, DATA-020 to DATA-024, DATA-005, OPS-003) covers the code in this Pull Request, which only reads the call log.

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
