Branch feat/a5-admin-users compared as `origin/main...HEAD`. 8 files reviewed.

### api/src/admin/admin-users.controller.ts

- SEC-007 OK: the class declares `@Can(AdminPolicy, 'administer')`, so all three routes are limited to administrators and none is left undeclared (admin-users.controller.ts:23).
- API-002 OK: the global authentication guard gives 401 for a missing token, and AdminPolicy gives 403 FORBIDDEN to a player (admin-users.controller.ts:23).
- API-007 OK: authorization is a global guard, so it runs before the `UserIdPipe` and the body schemas (401, then 403, then 400 or 404), and the e2e test proves 403 comes before 400 (admin-users.controller.ts:23).
- API-012 OK: no `@RateLimit` group, which matches "every other route: no limit" (admin-users.controller.ts:24).
- API-001 OK: the paths `users`, `users/:userId` and `admin/simulated-failure` sit under the global `/api` prefix and match the table of 5.5 (admin-users.controller.ts:29).
- API-003 OK: both bodies are validated by strict Zod schemas through `@Body({ schema })` before the handler runs (admin-users.controller.ts:38).
- API-003 WARNING: `:userId` is checked by a hand-written regex pipe, not by a Zod schema; the "URL ids are the exception" wording of API-003 can be read as covering this, but a Zod UUID schema mapped to 404 would follow the letter of the rule (admin-users.controller.ts:37).
- API-031 OK: the simulated failure is set from `@CurrentUser()`, and no user id is accepted from the request (admin-users.controller.ts:47).
- API-004 OK: every handler returns a value the service has mapped explicitly, never a Prisma object (admin-users.controller.ts:31).

### api/src/admin/admin-users.service.ts

- Section 5.5 OK: `select` reads only `id, email, role, plan, createdAt`, so `passwordHash` is never read or returned (admin-users.service.ts:18).
- API-004 OK: `toAdminUserView` maps each field explicitly to the 5.5 shape (admin-users.service.ts:27).
- API-006 OK: `createdAt` is sent as `toISOString()`, an ISO 8601 string in UTC (admin-users.service.ts:39).
- API-032 OK: `list()` returns every user without pagination (admin-users.service.ts:50).
- API-030 OK: `changePlan` writes only `plan` (admin-users.service.ts:63).
- OPS-004 OK: the plan is written to the database, and the guard reads the user again on every request, so the change applies at once (admin-users.service.ts:63).
- API-005 OK: an unknown id gives 404 NOT_FOUND, also when the row is deleted between the two queries (admin-users.service.ts:67).
- API-031 / AI-063 OK: the update targets only `callerId` (admin-users.service.ts:87).
- DATA-023 OK: the update is limited to `role: 'ADMINISTRATOR'` in the same statement, so a user who is not an administrator can never get a non-null `simulatedFailure`, even if demoted during the request (admin-users.service.ts:87).
- API-010 / API-011 OK: errors are `AppException`s with the codes `NOT_FOUND` and `FORBIDDEN`, both listed in API-011 (admin-users.service.ts:93).
- DATA-002 OK: enum values are written in capitals (admin-users.service.ts:87).

### api/src/admin/admin.module.ts

- No rule applies.

### api/src/admin/admin.schemas.ts

- API-003 OK: both schemas are `z.strictObject`, so unknown fields such as `role` or `userId` give 400 VALIDATION_FAILED (admin.schemas.ts:4).
- API-030 OK: the body holds `plan` only, `FREE` or `PREMIUM` (admin.schemas.ts:4).
- API-031 OK: `kind` is required and is one of the four failure kinds of 5.5, or null (admin.schemas.ts:13).
- DATA-002 OK: enum values are in capitals (admin.schemas.ts:5).

### api/src/admin/admin.spec.ts

- Tests are named after rule IDs (API-005, API-030, API-031, API-004, API-006) and check the pipe, the schemas and the mapping; nothing breaks a rule.

### api/src/admin/user-id.pipe.ts

- API-005 OK: a `:userId` that is not a UUID gives 404 NOT_FOUND, never 400, and the 404 is the same as for an unknown id (user-id.pipe.ts:16).
- API-010 / API-011 OK: the error is an `AppException('NOT_FOUND', …)` in the shape of API-010 (user-id.pipe.ts:9).

### api/src/app.module.ts

- No rule applies beyond registering AdminModule; the global filter and validation pipe from main are unchanged (app.module.ts:24).

### api/test/admin-users.e2e-spec.ts

- DATA-023 OK: the e2e tests check that `make-admin --demote` clears `simulatedFailure` and that the demoted user gets 403 at once (admin-users.e2e-spec.ts:297).
- OPS-004 OK: a test checks that a plan change shows on the player's next `GET /api/auth/me` (admin-users.e2e-spec.ts:189).
- Section 5.5 / API-030 / API-031 / API-005 / API-007 OK: the tests cover the role checks, the response shape without `passwordHash`, role changes refused, malformed and unknown ids, caller-only changes, and 403 before 400; each test uses its own unique users.

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
