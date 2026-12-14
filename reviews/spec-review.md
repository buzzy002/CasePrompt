Branch `feat/a1-api-skeleton` compared as `origin/main...HEAD`: 24 files reviewed (`reviews/` left out, no uncommitted changes).

Not applicable yet, because the code does not exist in this Pull Request or in `main`: the engine (ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024, OPS-003), accounts and guards (API-002, SEC-005 to SEC-007), rate limits (API-012), and `deploy/`. The application declares no route, so no MISSING TEST applies. This was a static review: I did not run the tests.

### api/.env.example

- SEC-004 OK: every variable read by `config.ts` is listed with a comment, and the only filled values are development defaults marked as such (.env.example:21-26).
- 0.1 OK: the 17 constants are listed, empty, and the defaults in the comments match the spec table (.env.example:40-73).
- AI-001 OK: `AI_PROVIDER`, `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` are documented with the condition that makes them required (.env.example:24-32).
- AI-003 OK: the API key is empty (.env.example:29).

### api/package-lock.json

- No rule applies.

### api/package.json

- No rule applies: it only adds `zod` (runtime) and `@standard-schema/spec` (types only).

### api/src/ai/ai.module.spec.ts

- AI-001 OK: covers `fake` and the startup refusal of `openrouter`; the missing and unknown value cases removed here are covered in `config.spec.ts:91` and `config.spec.ts:111` (ai.module.spec.ts:21).

### api/src/ai/ai.module.ts

- 0.1 OK: the provider name comes from the injected `AppConfig`, and `process.env` is no longer read here (ai.module.ts:10).
- AI-001 OK: the provider is chosen once at startup with no fallback to `fake`; `openrouter` still stops the server because `OpenRouterProvider` belongs to step E7, unchanged from `main` (ai.module.ts:22-28).
- AI-003 OK: the startup error contains no key (ai.module.ts:28).

### api/src/app.controller.spec.ts (deleted)

- No rule applies.

### api/src/app.controller.ts (deleted)

- Chapter 5 introduction OK: the "hello" route, which is not listed in 5.4, is gone.

### api/src/app.module.ts

- API-010 OK: the exception filter is registered globally (app.module.ts:18).
- API-003 OK: the validation pipe is registered globally (app.module.ts:20).
- 0.1 OK: the configuration parsed at startup is provided to every module through `ConfigModule.forRoot` (app.module.ts:15).

### api/src/app.service.ts (deleted)

- No rule applies.

### api/src/app.setup.ts

- API-001 OK: the global prefix is `api`, and only a JSON parser is registered (app.setup.ts:19, 26).
- SEC-001 OK: `trust proxy` is `1`, never `true` (app.setup.ts:22).
- SEC-003 OK: CORS is given only the origin of `FRONT_URL`, and is disabled when it is unset (app.setup.ts:24).
- API-003 (body limit) OK: JSON bodies are limited to 16 kB, and the filter turns the parser error into 400 `VALIDATION_FAILED` (app.setup.ts:26).
- API-003 (unknown path) OK: paths outside `/api` also get 404 `NOT_FOUND` in the API-010 shape (app.setup.ts:32).
- API-007 WARNING: the JSON parser is a global middleware, so it runs before any guard; once guards exist, malformed or oversized JSON sent without a token will get 400 instead of 401, and API-012 will not count it if the rate limit is a guard (app.setup.ts:26).
- API-003 WARNING: the parser skips any body whose type is not JSON, so a route with no body accepts a `text/plain` body of any size or content as if it were empty; nothing in it is read, but it is not rejected (app.setup.ts:26).

### api/src/common/errors.spec.ts

- API-011 OK: checks the exact list of codes and statuses (errors.spec.ts:6).
- API-010 OK: checks the body shape, and `details` only for `VALIDATION_FAILED` (errors.spec.ts:31, 44).

### api/src/common/errors.ts

- API-011 OK: the 20 codes and their HTTP statuses match the spec table exactly (errors.ts:7-28).
- API-010 OK: the body is `statusCode`, `code`, `message`, plus `details` only for `VALIDATION_FAILED` (errors.ts:60, 65).

### api/src/common/http-exception.filter.ts

- API-010 OK: every caught error is sent in the spec shape, including errors raised outside the `/api` prefix, because Nest also mounts its error handler at the root (http-exception.filter.ts:85-101).
- API-011 OK: unknown errors give 500 `INTERNAL_ERROR` with a fixed message, and framework messages are replaced by fixed ones (http-exception.filter.ts:51-56, 81).
- API-003 OK: malformed JSON and a body over 16 kB give 400 `VALIDATION_FAILED`, and an unmatched route gives 404 `NOT_FOUND` (http-exception.filter.ts:47, 63).
- SEC-008 OK: request bodies are never logged, and body parser errors are not logged at all (http-exception.filter.ts:91).
- API-005 WARNING: every `URIError` becomes 400 `VALIDATION_FAILED`, so a future `GET /api/games/%FF` will give 400 where API-005 requires 404 for a malformed id; no id route exists yet (http-exception.filter.ts:36).
- API-003 WARNING: body parser errors are recognised only by a list of `type` values, and a corrupt compressed body (`Content-Encoding: gzip`) has no `type`, so this client error gives 500 `INTERNAL_ERROR` instead of 400 (http-exception.filter.ts:12-26, 81).
- PRIV-001 WARNING: the full `error.stack` of any unexpected error is logged, and Prisma validation errors print the query arguments, so player texts, emails or password hashes could reach the server log once queries exist (http-exception.filter.ts:93-95).

### api/src/common/text.spec.ts

- Section 0 OK: covers code-point counting, trimming before measuring, and untrimmed passwords (text.spec.ts:4-30).

### api/src/common/text.ts

- Section 0 OK: lengths use `[...text].length`, texts are trimmed before measuring and returned trimmed, and passwords can opt out (text.ts:10, 31-33).

### api/src/common/validation.pipe.ts

- API-003 (validation) OK: a declared schema on a body, query or URL parameter is checked before the handler runs, and a failure gives 400 `VALIDATION_FAILED` (validation.pipe.ts:42-45).
- API-003 (empty body) OK: `emptyBody` accepts no body or `{}` and rejects unknown fields (validation.pipe.ts:10).
- API-010 OK: `details` is a list of `{ path, message }` (validation.pipe.ts:24-27).
- API-003 WARNING: the strictness check covers only a top-level `ZodObject`, so a non-strict object that is nested or wrapped in `.optional()` silently drops unknown fields, and a parameter declared without a schema is passed through unvalidated (validation.pipe.ts:52).

### api/src/config/config.module.ts

- 0.1 OK: one global module provides the parsed `AppConfig` (config.module.ts:8-16).

### api/src/config/config.spec.ts

- 0.1 OK: checks every default, the refused values and the frozen configuration (config.spec.ts:21, 64, 168).
- SEC-004 OK: checks each required variable, `FRONT_URL` in production, and that error messages never contain a value (config.spec.ts:91, 135, 150).
- AI-001 OK: checks the missing and unknown provider, and the missing OpenRouter settings (config.spec.ts:91, 111, 117).
- OPS-006 OK: checks the splitting, trimming and empty list of discount codes (config.spec.ts:176, 187).

### api/src/config/config.ts

- 0.1 (constants) OK: all 17 constants are read here under their spec names with the spec defaults (config.ts:54-75).
- 0.1 (validation) OK: whole numbers must be at least 1, the price and the rate must be positive decimals kept as strings, and the currency three capital letters (config.ts:19-35, 68-72).
- 0.1 (startup) OK: an invalid value throws a `ConfigError`, which stops the API (config.ts:178-180).
- SEC-004 OK: `JWT_SECRET`, `DATABASE_URL` and `AI_PROVIDER` are always required, the OpenRouter settings with `openrouter`, and `FRONT_URL` in production (config.ts:82-122).
- AI-001 OK: a missing or unknown `AI_PROVIDER` is refused, with no default (config.ts:89-94).
- AI-003 and SEC-008 OK: error messages give the variable name and a fixed reason, never the value (config.ts:159-164).
- OPS-006 OK: discount codes are split on commas, trimmed, and empty entries dropped (config.ts:43-48).
- SEC-003 OK: `FRONT_URL` is reduced to its origin, so a trailing slash or path cannot break the CORS comparison (config.ts:97-100).

### api/src/main.ts

- 0.1 and SEC-004 OK: the configuration is loaded before the application is created, and an invalid one ends the process with exit code 1 (main.ts:9-19, 23).
- 0.1 OK: the port comes from the config module instead of `process.env.PORT ?? 3000` (main.ts:29).
- API-003 OK: Nest's default body parser is disabled, so the 16 kB parser is the only one (main.ts:26).

### api/src/prisma/prisma.service.spec.ts

- SEC-004 OK: the service is built from the configuration; the removed missing `DATABASE_URL` cases are covered by `config.spec.ts:91` (prisma.service.spec.ts:5).

### api/src/prisma/prisma.service.ts

- SEC-004 OK: `DATABASE_URL` comes from `AppConfig`, which refuses to start without it (prisma.service.ts:12-14).
- Chapter 4 OK: PostgreSQL is still accessed only through Prisma (prisma.service.ts:9).

### api/test/app.e2e-spec.ts

- API-001 OK: checks that routes answer under `/api` only (app.e2e-spec.ts:109).
- API-003 OK: covers unknown fields, missing, malformed and oversized bodies, empty bodies, query strings, parameters and unknown routes (app.e2e-spec.ts:120-233).
- API-010 and API-011 OK: checks the error shape and that a crash leaks no internal detail (app.e2e-spec.ts:247, 256).
- SEC-001 and SEC-003 OK: checks `trust proxy` and the allowed origin (app.e2e-spec.ts:275, 292).

### api/test/schema.e2e-spec.ts

- SEC-004 OK: `DATABASE_URL` still comes from the environment, now through `loadConfig` (schema.e2e-spec.ts:20-27).
- DATA-003, DATA-006 and DATA-007 OK: the database tests are unchanged and still run against a real PostgreSQL (schema.e2e-spec.ts:135-315).

### Repository check

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 6, "verdict": "PASS"}
```
