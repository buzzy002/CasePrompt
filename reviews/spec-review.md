Branch feat/f4-auth-ui compared as `origin/main...HEAD`: 12 files reviewed (`reviews/` left out). There are no uncommitted changes. The spec-review files exist: `scripts/review.mjs` and `.github/workflows/spec-review.yml` are on HEAD (OPS-038 OK).

### frontend/src/App.vue

- Section 0 OK: the header texts ("Login", "Sign up", "Logout") are in English and no length is counted.
- API-052 OK: the user's email is rendered with `{{ auth.user.email }}`, not `v-html` (App.vue:38).
- SEC-006 OK: logout only clears the stored token and there is no refresh logic; after a reload, an UNAUTHENTICATED from `fetchMe` clears the session through the store (App.vue:10-19, 21-24).
- OPS-023 OK: the header has no admin link, so the dashboard stays hidden from players (App.vue:34-51).
- 0.1 OK: no configuration value is hard-coded.

### frontend/src/api/formErrors.spec.ts

- API-051 OK: tests check that the shown text is `messageFor(code)` and never the API's `message`, and that a non-ApiError falls back to INTERNAL_ERROR (formErrors.spec.ts:9-27).
- API-011 OK: tests check that VALIDATION_FAILED details go under their field, that details with no field are dropped, and that details are ignored for other codes (formErrors.spec.ts:29-52).

### frontend/src/api/formErrors.ts

- API-051 OK: the message comes only from `messageFor(code)`, and any error that is not an ApiError maps to INTERNAL_ERROR, so `error.message` is never shown (formErrors.ts:23-24, 35).
- API-010 / API-011 OK: `details` are read only for VALIDATION_FAILED, which API-011 allows to show next to each field; their `path` values match the dot-joined paths of api/src/common/validation.pipe.ts:12-18 (formErrors.ts:28-34).
- API-052 OK: this helper only returns strings, and the views render them with `{{ }}`.

### frontend/src/router/guard.spec.ts

- API-002 OK: tests check that a protected route without a token goes to /login with `redirect`, that one with a token is allowed, and that a public route is allowed (guard.spec.ts:40-65).
- OPS-023 OK: tests cover /admin with no token, an administrator after a reload, a player sent to /cases, and a non-auth error that keeps the session (guard.spec.ts:67-121).
- SEC-006 OK: a test checks that an expired token on /admin clears the session and goes to /login (guard.spec.ts:97-109).

### frontend/src/router/index.spec.ts

- No rule applies: the change only adds the `.js` import suffix and uses `router.resolve` instead of pushing, now that a guard exists.

### frontend/src/router/index.ts

- API-002 OK: routes with `requiresAuth` redirect to /login with `?redirect=` when no token is stored; the API still checks the token on every request (index.ts:80-82).
- OPS-023 OK: /admin loads the user if needed, sends a cleared session to /login and any non-ADMINISTRATOR to /cases, so the dashboard is reachable only for an administrator (index.ts:84-100).
- SEC-006 OK: the session-expired handler sends the player back to /login only from a protected page; there are no refresh tokens (index.ts:111-116).
- SEC-008 OK: nothing is logged.

### frontend/src/router/redirect.spec.ts

- Section 0 WARNING: these three tests cite no rule ID (redirect.spec.ts:5, 10, 23), which goes against the convention that tests cite IDs.

### frontend/src/router/redirect.ts

- No spec rule covers the redirect target. The check accepts only same-site paths, refusing `//`, `/\`, absolute URLs and non-strings (redirect.ts:5-15). Control characters such as `/\t/evil.example` are not refused, but `router.push` cannot leave the origin, so no rule is broken.

### frontend/src/stores/auth.spec.ts

- API-002 OK: tests check that the token is stored and loaded at startup, and that the client sends `Authorization: Bearer <token>` (auth.spec.ts:32-45, 191-217).
- API-020 OK: tests cover a failed login, register-then-login, the retry that skips a second sign-up for the same email typed with a space and capitals, and a retry with another email (auth.spec.ts:47-123).
- SEC-006 OK: tests check that UNAUTHENTICATED clears the token (with or without a redirect), that other errors keep the session, and that logout clears the token and the user (auth.spec.ts:125-189).

### frontend/src/stores/auth.ts

- API-002 OK: the token is given to the client's token getter and sent as a Bearer token on every request; UNAUTHENTICATED clears the session (auth.ts:45, 55-62).
- API-020 OK: the email and password go to the API exactly as typed, and the API trims and lowercases the email. The local retry key uses the same trim and lowercase as api/src/auth/auth.schemas.ts:14-16 (auth.ts:84-92).
- Section 0 OK: the password is never trimmed or measured, and only the email is trimmed (auth.ts:85).
- SEC-006 OK: there is no refresh token, and an expired token ends the session at the next API answer (auth.ts:47-62, 99-110).
- SEC-008 OK: no password or token is logged; the token is only kept in localStorage.
- API-020 WARNING: once an account is created, a retried sign-up with the same email skips `api.register` and logs in with whatever password was typed. A retry with a different password therefore shows "Wrong email or password." on the sign-up form, and the 8 to 128 rule is not checked again. This is a UX risk, not a broken rule (auth.ts:86-90).

### frontend/src/views/LoginView.vue

- Section 0 OK: only the email is checked trimmed, and the password is checked only as non-empty, untrimmed (LoginView.vue:26-28).
- API-051 OK: the error text comes from `formErrorsFor`, which picks it from the code (LoginView.vue:41).
- API-052 OK: error and field messages are rendered with `{{ }}`, with no `v-html` (LoginView.vue:72, 90, 95).
- API-020 OK: one message serves every login failure (INVALID_CREDENTIALS), so the form does not reveal which part was wrong.
- 0.1 OK: no configuration value is hard-coded.

### frontend/src/views/RegisterView.vue

- PRIV-001 OK: sign-up asks only for an email and a password (RegisterView.vue:59-94).
- PRIV-004 OK: the sign-up form links to the `/legal` page (RegisterView.vue:105-109).
- Section 0 OK: the password is not trimmed and no length is counted with `.length`; the 8 to 128 limit is shown as a hint and enforced by the API (RegisterView.vue:25-29, 86).
- API-051 OK: the error text comes from the code through `formErrorsFor`, and the typed email and password stay in the fields after a failure (RegisterView.vue:42).
- API-052 OK: every message is rendered with `{{ }}` (RegisterView.vue:73, 92, 97).
- 0.1 OK: "8 to 128" is the fixed rule of API-020, not a 0.1 configuration value.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
