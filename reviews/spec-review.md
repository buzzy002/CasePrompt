Branch feat/a1-api-skeleton compared as `origin/main...HEAD`: 22 files reviewed (reviews/ left out). There are no uncommitted changes.

### api/.env.example

- SEC-004 OK: lists every variable the API reads (secrets, deployment settings and all 17 constants), each with a comment and no production value. The only filled values are DATABASE_URL and AI_PROVIDER, each marked dev only (.env.example:21-26).
- AI-001 OK: AI_PROVIDER, OPENROUTER_API_KEY and OPENROUTER_MODEL are listed with their requirement, and the key is left empty (.env.example:24-32).
- Section 0.1 OK: every constant is present with its spec default stated, and empty values fall back to the default (.env.example:38-73).

### api/package-lock.json

- No rule applies.

### api/package.json

- No rule applies.

### api/src/app.controller.spec.ts

- No rule applies.

### api/src/app.controller.ts

- No rule applies (removing the default `GET /api` "hello" route matches the 6.6 note that it is replaced by `GET /api/health`).

### api/src/app.module.ts

- API-010 / API-011 OK: AllExceptionsFilter is registered globally as APP_FILTER (app.module.ts:17).
- API-003 OK: the Zod ValidationPipe is registered globally as APP_PIPE (app.module.ts:19).
- Section 0.1 OK: the parsed AppConfig is provided through ConfigModule.forRoot (app.module.ts:14).

### api/src/app.service.ts

- No rule applies.

### api/src/app.setup.ts

- API-001 OK: global prefix `api` (app.setup.ts:19).
- SEC-001 OK: `trust proxy` is set to 1, never true (app.setup.ts:22).
- SEC-003 OK: CORS origin is FRONT_URL from the config, or none when it is unset (app.setup.ts:24).
- API-003 OK: the only body parser is JSON with a 16 kB limit (app.setup.ts:7, 26), and paths outside the prefix get 404 NOT_FOUND in the API-010 shape (app.setup.ts:32-38).

### api/src/common/errors.spec.ts

- API-010 / API-011 OK: the tests check the exact code-to-status table, that `details` appears only for VALIDATION_FAILED, and that unknown errors map to INTERNAL_ERROR with no internal message (errors.spec.ts:6-116).

### api/src/common/errors.ts

- API-011 OK: ERROR_STATUS holds exactly the 20 codes of 5.2 with their HTTP statuses (errors.ts:7-28).
- API-010 OK: the body is `{ statusCode, code, message }`, with `details` only for VALIDATION_FAILED (errors.ts:56-75).

### api/src/common/http-exception.filter.ts

- API-010 OK: every caught error is sent through toErrorBody in the API-010 shape (http-exception.filter.ts:89-101).
- API-011 OK: framework HttpExceptions map only to codes of 5.2, and anything else is 500 INTERNAL_ERROR with a fixed message and no stack (http-exception.filter.ts:44-81).
- API-003 OK: malformed JSON and bodies over 16 kB give 400 VALIDATION_FAILED (http-exception.filter.ts:12-37, 63-69).
- API-005 WARNING: a URIError (bad percent-encoding in a URL parameter) always gives 400 VALIDATION_FAILED, and the global pipe also gives 400 for any parameter that fails its schema. Express only decodes route parameters, and every URL parameter in the spec is an id (`:gameId`, `:caseId`, `:userId`, `:fileName`), which must give 404 NOT_FOUND. No id route exists yet, but the step that adds them must override this; the e2e test currently enshrines the 400 (http-exception.filter.ts:36, 63).
- PRIV-001 / AI-051 WARNING: for INTERNAL_ERROR the filter logs the full message and stack of any error. Prisma and other library errors can embed query arguments (player texts, prompts) in their messages, and those would then reach the server log (http-exception.filter.ts:93-95).
- API-003 WARNING: FRAMEWORK_CODES has no entry for 400, so a Nest BadRequestException thrown outside the custom pipe (a built-in pipe used by a later step) would become 500 INTERNAL_ERROR instead of 400 VALIDATION_FAILED (http-exception.filter.ts:44-49).

### api/src/common/text.spec.ts

- Section 0 OK: the tests check code-point counting, trimming before measuring, and untrimmed passwords (text.spec.ts:4-34).

### api/src/common/text.ts

- Section 0 OK: lengths use `[...text].length` after trimming, never Zod's `.min()` / `.max()`, and `trim: false` is reserved for passwords (text.ts:7-11, 30-49).

### api/src/common/validation.pipe.ts

- API-003 OK: body, query and parameter schemas are validated before the handler, and a failure gives 400 VALIDATION_FAILED with `{ path, message }` details (validation.pipe.ts:21-33, 41-58).
- API-003 WARNING: the strictness check only inspects a top-level ZodObject. A non-strict object nested inside a strict one, or wrapped (`.optional()`, union, pipe), would silently drop unknown fields instead of rejecting them (validation.pipe.ts:52).

### api/src/config/config.module.ts

- Section 0.1 OK: one global module provides the AppConfig parsed at startup (config.module.ts:8-17).

### api/src/config/config.spec.ts

- Section 0.1 / SEC-004 / AI-001 OK: the tests cover every default, invalid values of each kind, missing required settings, the openrouter requirements, FRONT_URL in production, and error messages that hold no values (config.spec.ts:20-172).

### api/src/config/config.ts

- Section 0.1 OK: all 17 constants have the spec defaults; whole numbers are digits only and at least 1; PLAN_PREMIUM_PRICE and USD_TO_EUR_RATE are positive decimal strings; PLAN_CURRENCY is three capital letters; any invalid value throws ConfigError (config.ts:19-75, 170-180).
- SEC-004 OK: JWT_SECRET, DATABASE_URL and AI_PROVIDER are always required, FRONT_URL is required in production, empty values count as missing, and problems name the variable, never its value (config.ts:78-123, 149-164).
- AI-001 / AI-003 OK: an unknown or missing AI_PROVIDER, or openrouter without OPENROUTER_API_KEY / OPENROUTER_MODEL, is refused, and the key never appears in an error message (config.ts:89-114, 159-164).
- OPS-006 OK: DISCOUNT_CODES is split on commas, each code trimmed, empty entries dropped (config.ts:43-48, 73).

### api/src/main.ts

- Section 0.1 / SEC-004 / AI-001 OK: the configuration is loaded before the app is created, and a ConfigError exits with code 1, printing only variable names (main.ts:9-20).
- Section 0.1 OK: the port comes from the config module (main.ts:29).

### api/src/prisma/prisma.service.spec.ts

- SEC-004 OK: the test checks that the service takes DATABASE_URL from the injected config (prisma.service.spec.ts:5-16).

### api/src/prisma/prisma.service.ts

- SEC-004 OK: DATABASE_URL now comes from AppConfig, and the old direct read of process.env is removed (prisma.service.ts:12-15).

### api/test/app.e2e-spec.ts

- API-001 / API-003 / API-010 / API-011 / SEC-001 / SEC-003 OK: end-to-end tests cover the prefix, strict body, query and parameter validation, malformed and oversized bodies, unknown routes, the error shape, the hidden internal errors, CORS and trust proxy (app.e2e-spec.ts:109-294).

### api/test/schema.e2e-spec.ts

- SEC-004 OK: the database tests now get DATABASE_URL through the config module, with placeholders only for settings they do not use (schema.e2e-spec.ts:18-27, 37-43).

### OPS-038

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 4, "verdict": "PASS"}
```
