Branch feat/a1-api-skeleton compared as `origin/main...HEAD`: 19 files reviewed (`reviews/` left out). There are no uncommitted changes.

### api/.env.example

- SEC-004 OK: lists every variable that config.ts reads (NODE_ENV, PORT, JWT_SECRET, DATABASE_URL, AI_PROVIDER, OPENROUTER_API_KEY, OPENROUTER_MODEL, FRONT_URL and all 17 constants of 0.1), each with a comment and no real value (.env.example:1-68).
- AI-001 OK: documents AI_PROVIDER as `fake` | `openrouter` and the two OPENROUTER_* variables as required when it is `openrouter` (.env.example:20-27).
- AI-003 OK: no real API key, and the file says one never belongs here (.env.example:23).
- 0.1 OK: the constants and defaults in the comments match the table of section 0.1 (.env.example:35-68).

### api/package-lock.json

No rule applies.

### api/package.json

No rule applies.

### api/src/app.controller.spec.ts

No rule applies (deleted).

### api/src/app.controller.ts

- API-001 OK: the deletion removes the `GET /` "hello" route, which section 6 changes says is replaced, and no unlisted route remains (deleted file).

### api/src/app.module.ts

- API-010 OK: the global APP_FILTER sends every error through AllExceptionsFilter (app.module.ts:15-16).
- API-003 OK: the global APP_PIPE validates every body, query and parameter before the handler runs (app.module.ts:17-18).
- 0.1 OK: the configuration enters only through ConfigModule.forRoot(config) (app.module.ts:13).

### api/src/app.service.ts

No rule applies (deleted).

### api/src/app.setup.ts

- API-001 OK: global prefix `api` and a JSON-only body parser (app.setup.ts:19, 25).
- API-003 OK: a 16 kB body limit, and unmatched paths outside the prefix get 404 NOT_FOUND in the API-010 shape (app.setup.ts:7, 25, 31-38).
- SEC-001 OK: `trust proxy` is set to `1`, never `true` (app.setup.ts:22).
- SEC-003 OK: CORS origin is only config.frontUrl, or none when it is unset (app.setup.ts:24).
- 0.1 OK: no constant of 0.1 is hard-coded; BODY_LIMIT is a spec value of API-003, not a tunable constant (app.setup.ts:7).

### api/src/common/errors.spec.ts

- API-011 OK: checks that ERROR_STATUS is exactly the 20 codes and statuses of the table (errors.spec.ts:5-29).
- API-010 OK: checks the body shape, and that `details` appears only for VALIDATION_FAILED (errors.spec.ts:31-58).

### api/src/common/errors.ts

- API-011 OK: ERROR_STATUS holds exactly the codes of API-011 with their HTTP statuses, and ErrorCode is derived from it (errors.ts:7-28).
- API-010 OK: toBody() returns `{ statusCode, code, message }`, adding `details` only for VALIDATION_FAILED (errors.ts:56-60, 63-73).

### api/src/common/http-exception.filter.ts

- API-010 OK: every caught error is sent as `{ statusCode, code, message[, details] }` (http-exception.filter.ts:89-100).
- API-011 OK: framework exceptions map only to 401/403/404/429 codes of the table, and everything else becomes 500 INTERNAL_ERROR with no stack trace or internal message in the response (http-exception.filter.ts:44-49, 81).
- API-003 OK: body-parser errors (malformed JSON, too large) give 400 VALIDATION_FAILED, and Nest's unmatched-route 404 gives NOT_FOUND (http-exception.filter.ts:63-70).
- API-005 WARNING: every URIError (bad percent-encoding) becomes 400 VALIDATION_FAILED, but API-005 requires 404 for a malformed `:gameId`, `:caseId`, `:userId` or `:fileName`, so `/api/games/%FF` would break API-005 once those routes exist (http-exception.filter.ts:36).
- SEC-008 WARNING: the full stack and message of any unexpected error goes to the server log; a later step must make sure such errors never carry passwords, tokens, the API key or player text (SEC-008, PRIV-001, AI-051) (http-exception.filter.ts:93).

### api/src/common/text.spec.ts

- section 0 OK: checks code-point counting, trimming before measuring, and untrimmed passwords (text.spec.ts:3-35).

### api/src/common/text.ts

- section 0 OK: lengths are counted with `[...text].length` after `.trim()`, never with Zod's `.min()` / `.max()`, and `trim: false` keeps passwords as typed (text.ts:9, 29-48).
- section 0 OK: every message is in English (text.ts:36-46).

### api/src/common/validation.pipe.ts

- API-003 OK: a failed schema gives 400 VALIDATION_FAILED with `{ path, message }` details, and `emptyBody` accepts an empty body or `{}` but refuses unknown keys (validation.pipe.ts:10, 21-33).
- API-003 WARNING: the strictness check only looks at a top-level `z.ZodObject`, so a nested `z.object`, or one wrapped in `.optional()`, `.pipe()` or a transform, would silently drop unknown fields instead of rejecting them (validation.pipe.ts:52).
- API-005 WARNING: the pipe turns every failed `@Param` schema into 400 VALIDATION_FAILED, so later id routes will need their own mapping to 404 NOT_FOUND for malformed ids (validation.pipe.ts:44).

### api/src/config/config.module.ts

- 0.1 OK: a global module provides the AppConfig parsed once at startup, so other code injects it instead of reading process.env (config.module.ts:9-18).

### api/src/config/config.spec.ts

- 0.1 OK: checks every default, overrides, refusal of invalid whole numbers, decimals and currency, and freezing (config.spec.ts:21-104, 168-172).
- SEC-004 OK: checks that each required variable is enforced, that FRONT_URL is required in production, and that messages never contain values (config.spec.ts:88-166).
- AI-001 OK: checks that an unknown provider is refused and that `openrouter` requires its key and model (config.spec.ts:110-133).
- OPS-006 OK: checks discount-code parsing (config.spec.ts:175-191).

### api/src/config/config.ts

- 0.1 OK: all 17 constants have the defaults of the table; whole numbers are digits-only and at least 1; PLAN_PREMIUM_PRICE and USD_TO_EUR_RATE are positive decimal strings; PLAN_CURRENCY must be three capital letters; any invalid value throws (config.ts:20-36, 55-76, 171-181).
- SEC-004 OK: JWT_SECRET, DATABASE_URL and AI_PROVIDER are always required, the OPENROUTER_* variables when the provider is `openrouter`, and FRONT_URL in production; an empty value counts as missing (config.ts:79-124, 150-158).
- AI-001 OK: a missing or unknown AI_PROVIDER, or `openrouter` without a key or model, stops startup (config.ts:90-95, 105-115).
- AI-003 OK: error messages name only the variable and a fixed reason, never the value (config.ts:160-165).
- OPS-006 OK: DISCOUNT_CODES is split on commas, each code trimmed, empty entries dropped (config.ts:44-49).
- section 0 OK: `nonEmpty` uses `.length > 0` only as an emptiness test after trimming, which code points do not change (config.ts:38-41).

### api/src/main.ts

- 0.1 / SEC-004 OK: an invalid configuration logs only variable names and exits with code 1 before the app is created (main.ts:12-24).
- SEC-001 / SEC-003 / API-003 OK: the app is created with `bodyParser: false` and set up through setUpApp, so the settings are the same as in the e2e tests (main.ts:28-32).
- 0.1 OK: the port comes from config.port, not a literal (main.ts:33).

### api/test/app.e2e-spec.ts

- API-001 OK: checks that routes live under `/api` and that the hello route is gone (app.e2e-spec.ts:109-113, 235-240).
- API-003 OK: covers unknown keys, query and parameter validation, empty body / `{}`, malformed JSON, the 16 kB limit, unknown path or method giving 404, and the refusal of non-strict schemas (app.e2e-spec.ts:120-233, 267-273).
- API-010 / API-011 OK: checks the error shape and a 500 with no internal detail (app.e2e-spec.ts:247-265).
- SEC-001 / SEC-003 OK: checks `trust proxy === 1` and CORS limited to FRONT_URL (app.e2e-spec.ts:275-294).
- OPS-038 OK: scripts/review.mjs and .github/workflows/spec-review.yml both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 4, "verdict": "PASS"}
```
