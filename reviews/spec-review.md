Branch feat/f4-auth-ui compared as origin/main...HEAD, 15 files reviewed (`git diff HEAD --stat` shows no uncommitted changes).

### frontend/src/App.vue

- Section 0 OK: every UI string is in English ("Cases", "Plans", "Logout", "Login", "Sign up") (App.vue:41-57).
- 0.1 OK: no configuration constant is hard-coded in the header or the reload logic (App.vue:1-24).
- API-052 OK: the signed-in email is rendered with `{{ }}`, not `v-html` (App.vue:44-46).
- API-002 OK: after a reload with a stored token, the user is reloaded from `GET /api/auth/me`, and UNAUTHENTICATED is handed to the store, which clears the session (App.vue:10-19).
- SEC-006 OK: logout clears the token and the user, with no refresh-token logic anywhere (App.vue:21-24).
- OPS-023 OK: the header shows no admin entry, so nothing about the dashboard is visible to players (App.vue:38-59).

### frontend/src/api/formErrors.spec.ts

- API-051 OK: tests check that the text comes from `messageFor(code)` and never from the API's `message`, including for a non-ApiError (formErrors.spec.ts:9, formErrors.spec.ts:23).
- API-011 OK: tests check that VALIDATION_FAILED `details` go under their field, unknown paths are dropped, and other codes show no details (formErrors.spec.ts:29, formErrors.spec.ts:46).

### frontend/src/api/formErrors.ts

- API-051 OK: the form message is always `messageFor(code)`, and an error that is not an ApiError maps to INTERNAL_ERROR (formErrors.ts:23-24, formErrors.ts:35).
- API-010 / API-011 OK: `details` are read only for VALIDATION_FAILED and only for the form's own fields, which API-011 allows ("MAY also show `details` next to each field") (formErrors.ts:28-33).
- Section 0 OK: English comments and identifiers, no length counted with `.length` (formErrors.ts:1-36).

### frontend/src/components/common/BaseInput.vue

- Section 0 OK: the new `invalid` prop adds no native `minlength`/`maxlength`, and the comment keeps the code-point and no-trim rule for passwords (BaseInput.vue:4-8, BaseInput.vue:51-52).
- API-052 OK: the label is rendered with `{{ }}` (BaseInput.vue:40-42).

### frontend/src/components/common/PaperCard.vue

- Section 0 OK: the paperclip is a decorative SVG with `aria-hidden="true"` and `focusable="false"`, using theme colour classes, with English comments (PaperCard.vue:17-37).
- 0.1 OK: the SVG holds no configuration constant (PaperCard.vue:17-37).

### frontend/src/router/guard.spec.ts

- API-002 OK: tests cover a protected route without a token (redirect to /login with `?redirect=`), with a token, and a public route (guard.spec.ts:40-63).
- OPS-023 OK: tests cover the admin route without a token, after a reload as an administrator, as a player, and on a non-401 error (guard.spec.ts:67, guard.spec.ts:78, guard.spec.ts:88, guard.spec.ts:111).
- SEC-006 OK: a test checks that an expired token on the admin route clears the session and goes to /login (guard.spec.ts:97).

### frontend/src/router/index.spec.ts

- WARNING (style): the changed test is named "resolves /games/123 to GameView" with no rule ID, against the project convention of naming tests after the rules they check (index.spec.ts:5).

### frontend/src/router/index.ts

- API-002 OK: a route with `requiresAuth` and no token goes to /login with the target in `?redirect=` (index.ts:80-82).
- OPS-023 OK: the admin route loads the user if needed and lets only an ADMINISTRATOR in; a player goes to /cases, and the API still refuses with 403 (index.ts:84-99).
- SEC-006 OK: when the session expires on a protected page, the player goes back to /login with the current path kept (index.ts:111-116).
- Section 0 OK: English comments, and no hard-coded configuration value (index.ts:73-118).

### frontend/src/router/redirect.spec.ts

- WARNING (style): the tests are named without a rule ID ("keeps a path of this site", "refuses another site…"), against the project convention, although no spec rule covers the redirect check (redirect.spec.ts:5, redirect.spec.ts:10).

### frontend/src/router/redirect.ts

- Section 0 OK: English code; only paths of this site are accepted (they must start with `/`; `//` and `/\` are refused), with a fallback to /cases. This is a defence the spec does not require and does not contradict (redirect.ts:6-14).

### frontend/src/stores/auth.spec.ts

- API-002 OK: tests check that login stores the token and loads the user, that a saved token is picked up at startup, and that the client sends `Authorization: Bearer` (auth.spec.ts:32, auth.spec.ts:191, auth.spec.ts:198).
- API-020 OK: tests cover a failed login storing nothing, register-then-login, a retry after a failed login that does not create the account again (email typed with a space and capitals), and a retry with another email (auth.spec.ts:47, auth.spec.ts:63, auth.spec.ts:82, auth.spec.ts:105).
- SEC-006 OK: tests check that UNAUTHENTICATED clears the token (with and without redirect), that another error keeps the session, and that logout clears everything (auth.spec.ts:125, auth.spec.ts:144, auth.spec.ts:160, auth.spec.ts:175).

### frontend/src/stores/auth.ts

- Section 0 OK: the password is passed to `api.register` and `api.login` exactly as typed, never trimmed (auth.ts:87, auth.ts:90).
- API-020 OK: the email is sent as typed and trimmed and lowercased only to compare it with the account already created, the same way the API stores it, so a retry only logs in (auth.ts:85-91).
- API-002 OK: the client reads the token on every request through `setTokenGetter`, and the header is set as `Bearer <token>` in client.ts:87 (auth.ts:45).
- SEC-006 OK: UNAUTHENTICATED clears the session and triggers the redirect to /login; if `me()` fails just after login, the session is cleared too (auth.ts:55-62, auth.ts:68-74).
- SEC-008 OK: the store never logs the password, the token or a request body (auth.ts:1-122).
- PRIV-001 OK: sign-up sends only the email and the password (auth.ts:87).

### frontend/src/style.css

- 0.1 OK: the two new variables `--color-clip` and `--color-clip-shine` are theme colours, not configuration constants of 0.1 (style.css:16-17).

### frontend/src/views/LoginView.vue

- Section 0 OK: the password is checked only for emptiness, without trimming, and only the email is trimmed for the emptiness check (LoginView.vue:26-28).
- API-051 OK: the form error comes from `formErrorsFor`, so from `code`, never from `message` (LoginView.vue:41).
- API-020 OK: a wrong email and a wrong password both show the single INVALID_CREDENTIALS text (LoginView.vue:41, LoginView.vue:99-101).
- API-052 OK: field and form errors are rendered with `{{ }}` (LoginView.vue:76, LoginView.vue:100).
- API-002 OK: after login, the player is sent to the `?redirect=` target through `safeRedirect`, and the query is passed on to the sign-up link (LoginView.vue:38, LoginView.vue:111).

### frontend/src/views/RegisterView.vue

- Section 0 OK: the password is never trimmed, and the email is trimmed only for the emptiness check (RegisterView.vue:27-29).
- API-020 OK: the 8 to 128 rule is left to the API and shown as a hint, hidden while a password error is shown (RegisterView.vue:89-91).
- API-051 OK: the form error comes from `formErrorsFor`, so from `code` (RegisterView.vue:42).
- API-052 OK: field and form errors are rendered with `{{ }}` (RegisterView.vue:97, RegisterView.vue:102).
- PRIV-004 OK: the sign-up form links to the public `/legal` page (RegisterView.vue:112-114).
- PRIV-001 OK: the form asks only for the email and the password (RegisterView.vue:60-87).

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
