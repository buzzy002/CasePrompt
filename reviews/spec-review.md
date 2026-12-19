Branch feat/a2-auth compared with `origin/main...HEAD`: 26 files reviewed (reviews/ excluded). There are no uncommitted changes.

### api/README.md

No rule applies.

### api/package-lock.json

No rule applies.

### api/package.json

- API-030 OK: the `make-admin` script runs `tsx scripts/make-admin.ts`, matching `npm run make-admin -- <email> [--demote]` (package.json:27).
- SEC-005 OK: the dependency is `@nestjs/authentication`, the library SEC-005 requires for `PasswordHasher` (package.json:30).

### api/scripts/make-admin.ts

- API-030 OK: it parses `<email> [--demote]`, then calls `changeRole`. No API route exists for roles (make-admin.ts:14-41).
- SEC-004 OK: `DATABASE_URL` is read through the config module (`loadDatabaseConfig`), and the script exits non-zero when the value is missing (make-admin.ts:20-29).
- Section 0 OK: messages are in English, and the role values are in capitals (make-admin.ts:37-40).

### api/src/app.module.ts

- API-002, SEC-007, API-012 OK: `AuthModule` is imported globally, so its authentication, authorization and throttler setup applies to every route (app.module.ts:21).

### api/src/auth/admin.policy.ts

- SEC-007 OK: `AdminPolicy.administer` is a policy method for `@Can(AdminPolicy, 'administer')` and allows only `ADMINISTRATOR` (admin.policy.ts:12-14).
- API-002 OK: a guest gets 401 and a player gets 403, as the e2e test confirms (admin.policy.ts:12).

### api/src/auth/auth.controller.ts

- SEC-007 OK: every route declares access. register and login are `@Public()`; `GET /me` and `DELETE /me` are `@Can.Anyone()` (auth.controller.ts:38,49,66,76).
- Section 5.4 OK: the four `/api/auth/*` routes have the specified methods, bodies and statuses (201 UserView, 200 `{ accessToken, expiresIn }`, 200 UserView, 204) (auth.controller.ts:40-88).
- API-020 OK: login returns the same `INVALID_CREDENTIALS` 401 for an unknown email and for a wrong password (auth.controller.ts:26-27,57-59).
- API-021 OK: `DELETE /me` checks the password again before deleting, and administrators are not excluded (auth.controller.ts:84-87).
- PRIV-003 OK: the account is deleted at once through `UsersRepository.delete` (auth.controller.ts:87).
- API-004 OK: responses are explicit mappings (`toUserView`, a `{ accessToken, expiresIn }` literal), never a Prisma or library object (auth.controller.ts:45,62,69).
- API-012 OK: register is in the `register` group; login and `DELETE /me` share the `login` group (auth.controller.ts:39,50,77).
- API-010, API-011 OK: errors are `AppException` with the codes `INVALID_CREDENTIALS` and `EMAIL_TAKEN` from the API-011 table (auth.controller.ts:27).
- API-003 OK: every body is validated by a strict Zod schema through `@Body({ schema })` (auth.controller.ts:42,54,82).

### api/src/auth/auth.module.ts

- SEC-006 OK: the access token TTL is `1d`, and `refreshToken: false` means there are no refresh tokens (auth.module.ts:16,31,35).
- API-002 OK: the global authentication guard requires a token on every route not marked `@Public()` (auth.module.ts:24-37).
- SEC-007 OK: `AuthorizationModule` refuses any route that has no declaration, as the e2e test confirms (auth.module.ts:40).
- SEC-004 OK: the JWT key comes from `config.jwtSecret` (config module) (auth.module.ts:28).
- API-012 OK: one named throttler per group, with the limits injected from `RATE_LIMITS` (auth.module.ts:42-47).

### api/src/auth/auth.schemas.spec.ts

- API-020, API-021, API-003, section 0 OK: tests cover trimming and lowercasing, the 254 limit, 8 to 128 code points with no trimming, unknown fields and the delete-account body (auth.schemas.spec.ts:8-65).

### api/src/auth/auth.schemas.ts

- API-020 OK: the email is trimmed, measured in code points (max 254), lowercased, then checked with `z.email` (auth.schemas.ts:14-16).
- Section 0, API-020 OK: the sign-up password is 8 to 128 code points, measured with `trim: false` (auth.schemas.ts:28).
- API-003 OK: every schema is a `z.strictObject` (auth.schemas.ts:25,32,36).

### api/src/auth/credentials.service.spec.ts

- SEC-005 OK: tests check that an unknown email is still verified against a dummy hash, and that only a hash is stored (credentials.service.spec.ts:8-28).

### api/src/auth/credentials.service.ts

- SEC-005 OK: hashing uses the library's `PasswordHasher` with its default (slow) settings, and the password is never stored in clear (credentials.service.ts:11,16).
- SEC-005 OK: for an unknown email, `verify(password, undefined)` runs the library's dummy-hash check, so response time does not reveal which emails exist (credentials.service.ts:24-27).
- API-021 OK: `checkPassword` verifies against the stored hash of the current account (credentials.service.ts:32-35).

### api/src/auth/jwt.auth.ts

- API-002 OK: bearer JWTs are verified for signature and expiry, and the user is read again from the database on every request (jwt.auth.ts:27-29).
- API-002 OK: if the user no longer exists (`null`), the request gets 401 `UNAUTHENTICATED`, as the e2e test confirms (jwt.auth.ts:28).

### api/src/auth/rate-limit.spec.ts

- API-012 OK: tests cover the limits of the table, per-user versus per-IP tracking, and one key per group and client (rate-limit.spec.ts:10-37).

### api/src/auth/rate-limit.ts

- API-012 OK: the five groups and their limits match the table (5/15 min, 5/min, 20/min, 10/min, 5/15 min) (rate-limit.ts:40-52).
- API-012 OK: routes of one group share one counter per client, because the key is `group:tracker` and not the route (rate-limit.ts:106).
- API-012 OK: signed-in requests are counted per user and all others per IP; `req.ip` comes from `trust proxy` 1 (SEC-001) (rate-limit.ts:87-89).
- API-007 OK: the throttler is a route guard, so it runs after the global authentication (401) and authorization (403) guards and before validation (400) (rate-limit.ts:66-71).
- API-012 WARNING: a request without a valid token on a signed-in route (for example `DELETE /api/auth/me`) gets 401 before the throttler runs, so it is never counted. API-012 says "every request counts" and "any request without a valid token [is] counted per client IP", but API-007 puts the 401 first, so the spec is ambiguous here and a clarification is worth proposing (rate-limit.ts:66).
- Section 0.1 OK: the limits are spec values of API-012, not tunable constants of 0.1 (rate-limit.ts:35-52).

### api/src/auth/rate-limits.module.ts

- API-012 OK: provides `DEFAULT_RATE_LIMITS` under `RATE_LIMITS`; only the tests override it (rate-limits.module.ts:6).

### api/src/config/config.spec.ts

- SEC-004, API-030 OK: tests check that `loadDatabaseConfig` needs only `DATABASE_URL`, and refuses to run without it, naming the variable (config.spec.ts:268-282).

### api/src/config/config.ts

- Section 0.1, SEC-004 OK: `DATABASE_URL` for the script is read and validated in the config module, and a missing value raises `ConfigError` (config.ts:263-278).

### api/src/users/make-admin.spec.ts

- API-030 OK: tests cover parsing the arguments, the position of `--demote`, and refusing invalid input (make-admin.spec.ts:4-27).

### api/src/users/make-admin.ts

- API-030 OK: makes the user `ADMINISTRATOR`, or `PLAYER` with `--demote` (make-admin.ts:38-43).
- DATA-023 OK: demoting to `PLAYER` also sets `simulatedFailure` to null (make-admin.ts:41).
- API-020 OK: the email argument is trimmed and lowercased, matching how emails are stored (make-admin.ts:23).

### api/src/users/user.spec.ts

- API-004, DATA-023 OK: tests check that `toUserView` maps exactly the fields of UserView, and that `simulatedFailure` is null for a non-administrator (user.spec.ts:10-31).

### api/src/users/user.ts

- Section 5.3, API-004 OK: `UserView` is `{ id, email, role, plan, simulatedFailure }`, built by an explicit mapping (user.ts:16-38).
- DATA-023 OK: `simulatedFailure` is forced to null unless the role is `ADMINISTRATOR` (user.ts:35-36).
- SEC-006 OK: `refreshTokens: false` in the library's type declaration (user.ts:45).

### api/src/users/users.module.ts

No rule applies.

### api/src/users/users.repository.ts

- API-004 OK: queries select an explicit allowlist (`USER_FIELDS`), and `passwordHash` never leaves the repository except for the credential checks (users.repository.ts:8-14,26-45).
- API-011 OK: a unique-email violation (P2002, races included) becomes 409 `EMAIL_TAKEN` (users.repository.ts:56-64).
- PRIV-001 OK: sign-up stores only the email and the password hash; role and plan take their defaults (users.repository.ts:48-53).
- DATA-006, API-021 OK: deleting the user relies on the schema's Cascade (games and child rows) and SetNull (AiCall), which the e2e test checks (users.repository.ts:74-76).

### api/test/app.e2e-spec.ts

- SEC-007 OK: the test-only controller is now marked `@Public()`, so the deny-by-default guard lets it through (app.e2e-spec.ts:30).

### api/test/auth.e2e-spec.ts

- API-002, API-012, API-020, API-021, API-030, DATA-006, DATA-023, SEC-005 to SEC-008, PRIV-003 OK: these rules are covered against a real database, with a unique email per test and cleanup of only those rows (auth.e2e-spec.ts:156-808).
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
