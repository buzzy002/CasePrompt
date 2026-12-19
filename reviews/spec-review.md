Branch feat/a3-quota compared as `origin/main...HEAD`, 4 files reviewed.

### api/src/quota/quota.module.ts

- Section 0 OK: code and comments are in English, and the enum values are in capitals.
- 0.1 OK: the module only provides QuotaService and holds no constants (quota.module.ts:5).

### api/src/quota/quota.service.spec.ts

- OPS-001 OK: the tests check that the month bounds are UTC, including at the edge of a month (quota.service.spec.ts:5).
- OPS-002 OK: the tests check that the FREE and PREMIUM limits come from the config constants (quota.service.spec.ts:27).
- ENG-083 OK: a test checks that administrators get no limit, whatever their plan (quota.service.spec.ts:37).
- Section 0 OK: everything is in English, the enum values are in capitals, and the tests are named after rule IDs.

### api/src/quota/quota.service.ts

- OPS-001 OK: it counts the user's games with `startedAt` in [first instant of the UTC month, first instant of the next month), computed with `Date.UTC` (quota.service.ts:9, quota.service.ts:73).
- OPS-002 OK: the limit is `QUOTA_FREE_GAMES_PER_MONTH` or `QUOTA_PREMIUM_GAMES_PER_MONTH` from `AppConfig.constants`, and administrators have none (quota.service.ts:22).
- 0.1 OK: no quota value is hard-coded; both limits are read from the config module (quota.service.ts:70).
- OPS-003 OK: one `$transaction` first locks the user's row with `SELECT ... FOR UPDATE`, then counts and runs `create(tx)` inside the same transaction (quota.service.ts:58, quota.service.ts:60).
- OPS-003 OK (test): `api/test/quota.e2e-spec.ts:194` sends two parallel starts on the last slot against the real PostgreSQL, checks that exactly one game is created, and checks that the other gets `QUOTA_EXHAUSTED` (quota.service.ts:58).
- OPS-004 OK: role and plan are read inside the transaction after the lock, so a plan change applies at once (quota.service.ts:60).
- ENG-083 OK: when the quota is used up it throws 429 `QUOTA_EXHAUSTED` before `create` runs, so no game is created (quota.service.ts:77).
- API-002 OK: a user row that no longer exists gives 401 `UNAUTHENTICATED` (quota.service.ts:63).
- API-010 / API-011 OK: errors go through `AppException`, which only accepts codes of API-011 and builds the API-010 body (quota.service.ts:64, quota.service.ts:78).
- API-004 OK: this is not a handler; it returns whatever the caller's `create` returns, and the mapping to the 5.3 shapes is left to the route of step E4 (quota.service.ts:85).
- OPS-012 OK: no AiCall is written; the quota check makes no model call (quota.service.ts:54).
- Section 0 OK: everything is in English, the enum values are in capitals, and no length is measured.
- OPS-003 WARNING: the interactive transaction keeps Prisma's default `timeout` and `maxWait`, so under heavy contention on one user's row a start could fail with a Prisma transaction error, which would become 500 `INTERNAL_ERROR` instead of a clean answer; this breaks no rule (quota.service.ts:58).

### api/test/quota.e2e-spec.ts

- OPS-003 OK: two parallel `withQuota` calls run on the real database, each with a 300 ms pause between the check and the insert. The test asserts one fulfilled and one rejected with `QUOTA_EXHAUSTED` (429 through `ERROR_STATUS`), and that the game count rises by exactly one (quota.e2e-spec.ts:194).
- OPS-001 OK: the tests cover games from last month (not counted), a game at the first instant of the month (counted), finished games and replays (counted), and only the user's own games (quota.e2e-spec.ts:124).
- OPS-004 OK: the tests check that a plan change in both directions applies at once to the current month (quota.e2e-spec.ts:177).
- ENG-083 OK: the tests check that at the limit `create` is never called and no game is created, and that an administrator is not limited (quota.e2e-spec.ts:102, quota.e2e-spec.ts:118).
- 0.1 OK: the low limits are passed through `loadConfig`, not hard-coded in the code under test (quota.e2e-spec.ts:37).
- Section 0 OK: everything is in English, the tests are named after rule IDs, mocks use `vi.fn()`, each test has its own rows deleted afterwards, and no shared table is truncated.

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
