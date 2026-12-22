Branch `feat/a6-admin-costs` compared with `origin/main...HEAD`: 9 files reviewed (`reviews/` excluded).

### api/src/admin/admin-calls.service.ts

- API-004 OK: `toCallView` maps each selected column into a `CallView`, and of the user only `email` is read, so no Prisma object or `passwordHash` is returned (admin-calls.service.ts:33-72).
- OPS-013 OK: rows are ordered by `createdAt` then `id`, newest first, `limit + 1` rows are read, `nextCursor` is the last row's id or null, and each row has exactly the 15 listed fields (admin-calls.service.ts:83-95).
- OPS-013 OK: an unknown `cursor` throws 400 `VALIDATION_FAILED`, and the next page starts strictly after the cursor's `(createdAt, id)` (admin-calls.service.ts:98-113).
- API-006 OK: `createdAt` is written with `toISOString()` (UTC), and `costUsd` / `costEur` are strings with 8 decimals from `Decimal.toFixed(8)` (admin-calls.service.ts:57, 64-65).
- AI-051 OK: the select reads no prompt, model answer or provider body, so none can reach the response (admin-calls.service.ts:33-49).
- DATA-008 OK: costs stay `Decimal` until they are written as strings (admin-calls.service.ts:64-65).
- API-010 / API-011 OK: the only error is `VALIDATION_FAILED`, built by the shared `validationException` (admin-calls.service.ts:104).

### api/src/admin/admin-costs.controller.ts

- SEC-007 OK: the controller declares `@Can(AdminPolicy, 'administer')`, so both routes are limited to administrators (admin-costs.controller.ts:14).
- Section 5.5 OK: `GET /api/admin/costs` and `GET /api/admin/calls` match the routes listed in the table (admin-costs.controller.ts:23, 31).
- API-003 OK: both queries go through the global Zod validation pipe with strict schemas before the handler runs (admin-costs.controller.ts:25, 33).
- API-007 OK: the role check runs before the query is validated; the e2e test gets 403 even with an unknown parameter (admin-costs.controller.ts:14).
- API-012 OK: no rate limit is applied, as required for "every other route".
- API-004 OK: the handlers return the mapped `CostsView` and `CallsPage` shapes from the services (admin-costs.controller.ts:27, 35).

### api/src/admin/admin-costs.service.ts

- OPS-020 OK: days are compared as UTC dates on a `TIMESTAMP(3)` column holding UTC, from `from` up to but not including `to + 1`, so both ends are whole days (admin-costs.service.ts:123-133).
- OPS-021 OK: simulated calls are excluded from both the daily sums and the per-player sums, and failed real calls are counted (admin-costs.service.ts:130, 159).
- OPS-022 OK: `totals` and `perDay` have the required fields, days without calls are filled with zeros, and a null `costEur` counts as 0 through `coalesce` and `?? 0` (admin-costs.service.ts:75-84, 128, 183).
- OPS-022 OK: `perPlayer` has one entry per user with a real call in the range, most expensive first, `gamesStarted` counted in the range, and deleted accounts grouped under null `userId` with `gamesStarted` 0 (admin-costs.service.ts:153-198).
- DATA-008 OK: euro sums are exact PostgreSQL numerics read back into `Prisma.Decimal` and added as Decimals, never as floats (admin-costs.service.ts:128, 142, 60).
- API-006 OK: every amount is a string with 8 decimals, and `date` is `YYYY-MM-DD` (admin-costs.service.ts:70, 123, 197).
- API-004 OK: raw and grouped rows are mapped field by field into the documented shapes (admin-costs.service.ts:134-145, 191-198).
- Section 0.1 OK: no configuration constant is used or hard-coded here.

### api/src/admin/admin-costs.spec.ts

- Section 0 OK: the tests are in English and named after rule IDs (`OPS-020`, `OPS-013`, `OPS-022`, `DATA-008`), and they use no database.

### api/src/admin/admin.module.ts

- Section 5.5 OK: it registers the new controller and services, and adds no route outside the spec.

### api/src/admin/admin.schemas.ts

- API-003 OK: `costsQuerySchema` and `callsQuerySchema` are `z.strictObject`, so unknown or repeated parameters give 400 `VALIDATION_FAILED` (admin.schemas.ts:36, 43).
- API-006 OK: `from` / `to` must be real calendar days written `YYYY-MM-DD` (admin.schemas.ts:22-33).
- OPS-013 OK: `limit` is a whole number from 1 to 100 with default 50, and a malformed `cursor` (not a UUID) is refused with 400 (admin.schemas.ts:44-53).
- Section 0 OK: no length rule on player or model text applies, and the enum values stay in capitals (admin.schemas.ts:6, 16).

### api/src/admin/cost-range.ts

- OPS-020 OK: `to` defaults to today in UTC and `from` defaults to `to` minus 29 days (cost-range.ts:36-41).
- OPS-020 OK: `to` before `from`, or a range of more than 366 days counting both ends, gives 400 `VALIDATION_FAILED` (cost-range.ts:43-56).
- Section 0.1 OK: 29 and 366 are fixed values of OPS-020, not configuration constants, so writing them as constants here is allowed (cost-range.ts:7, 10).
- API-010 / API-011 OK: errors use `validationException`, which gives the API-010 shape with `details` (cost-range.ts:45, 50).

### api/src/admin/user-id.pipe.ts

- API-005 OK: the UUID pattern is only exported for reuse, and a malformed `:userId` still gives 404 `NOT_FOUND` (user-id.pipe.ts:5-21).

### api/test/admin-costs.e2e-spec.ts

- Database test convention OK: each test uses its own users and a random far-future period, and deletes only its own rows without truncating shared tables (admin-costs.e2e-spec.ts:75-81, 114-118).
- Section 0 OK: the tests are in English and named after rule IDs (section 5.5, OPS-013, OPS-020 to OPS-022, DATA-008, API-003, AI-051).
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
