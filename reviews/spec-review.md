Branch `ops/b7-deploy` compared as `origin/main...HEAD`. 21 files reviewed.

### .dockerignore

- SEC-004 OK: the build context leaves out everything except `api` and `cases`, and every `.env` and `.env.*` file is excluded too, so no secret can enter the API image (.dockerignore:3-7).

### .github/workflows/deploy.yml

- OPS-032 OK: the workflow runs when the `ci` workflow completes on a `push` to `main`, and only when it succeeded, so a merge into `main` deploys automatically (deploy.yml:6-10, 29-31).
- OPS-033 OK: the release script (migrations) runs in a one-off container of the new image before `up -d`, under `set -e`, so a failed migration stops the deployment while the previous container keeps running (deploy.yml:88-93).
- OPS-036 OK: `case:load --all` runs inside the same release step before the containers are replaced, so a refused load stops the deployment with the previous version still running (deploy.yml:92).
- OPS-034 OK: `docker compose up -d --wait` fails the deployment when the new API's health check (`GET /api/health`) does not pass (deploy.yml:93).
- OPS-031 OK: this workflow adds a post-merge job only and leaves the Pull Request checks unchanged (ci, case-check, trap-check, spec-review).
- CASE-032 OK: the `case:check` workflow is not touched by this change.
- AI-072 OK: the trap-test check workflow is not touched by this change.
- OPS-038 OK: both `scripts/review.mjs` and `.github/workflows/spec-review.yml` exist.
- OPS-033 WARNING: `up -d --wait` stops the old API before the new one is healthy, so a new image that passes the release but fails its health check leaves no running version and nothing rolls back automatically (deploy.yml:93).
- OPS-036 WARNING: the `latest` tags are pushed in the build job, before the release has succeeded on the server, so a manual `docker compose up -d` without `IMAGE_TAG` would start a version whose release failed; only deploy/README.md guards against this (deploy.yml:56, 67).

### CLAUDE.md

No rule applies.

### api/Dockerfile

- SEC-004 OK: no secret or `.env` file is copied into the image; every value comes from the container's environment at run time (Dockerfile:36-43).
- API-040 OK: `cases/` (with `cases/images/`) is copied to `/app/cases`, next to `/app/api`, so `CASES_DIR` (`api/src/cases/case-files.ts:12`) and the image module find the files at their relative paths (Dockerfile:43).
- OPS-033 OK: the default command is `scripts/start.sh`, which runs the release before the API starts (Dockerfile:47).

### api/README.md

No rule applies.

### api/package-lock.json

No rule applies.

### api/package.json

- OPS-033 OK: `prisma` and `tsx` move to `dependencies`, so `npm ci --omit=dev` keeps the migration, `case:load` and `make-admin` commands available in the production image (package.json:44, 47).

### api/scripts/release.sh

- OPS-033 OK: `npm run db:deploy` (`prisma migrate deploy`) runs first, under `set -e` (release.sh:4, 8).
- OPS-036 OK: `case:load -- --all` then loads every case file and retires the cases without a file (`retireOthers: all` in `api/src/cases/case-load.ts:101`), after the migrations (release.sh:11).
- CASE-036 OK: the script never passes `--reset-games`, and `runCaseLoad` refuses that flag in production anyway (release.sh:11, case-load.ts:69).

### api/scripts/start.sh

- OPS-033 OK: the release script runs, and must succeed under `set -e`, before `node dist/main.js` starts, so the API accepts no request before the migrations are applied (start.sh:4, 7-8).

### api/src/app.module.ts

- OPS-034 OK: `HealthModule` is registered in the application module, under the global `/api` prefix (app.module.ts:35).
- API-010 OK: the module adds no filter of its own; the global `AllExceptionsFilter` still formats every error (app.module.ts:43).

### api/src/health/health.controller.ts

- OPS-034 OK: the handler runs `SELECT 1` and answers 200 `{ status: "ok" }`, or 503 when the database cannot be reached (health.controller.ts:28-37).
- API-010 / API-011 OK: the failure throws `AppException('SERVICE_UNAVAILABLE', …)`, a code listed for this route in API-011 (health.controller.ts:32-35).
- API-004 OK: the response is a literal `HealthView`, not a Prisma object (health.controller.ts:37).
- SEC-007 / API-002 OK: the route is declared `@Public()`, as section 5.4 requires (health.controller.ts:24).
- API-012 OK: no `@RateLimit` is applied, matching "every other route: no limit" (health.controller.ts:24-26).
- SEC-008 OK: the log line holds only the error name and code, never the driver message, which could contain connection settings (health.controller.ts:31).
- API-001 OK: the route is served at `/api/health` through the global prefix (health.controller.ts:13).

### api/src/health/health.module.ts

- OPS-034 OK: the module declares the controller; `PrismaService` comes from the global `PrismaModule` (health.module.ts:4).

### api/test/health.e2e-spec.ts

- OPS-034 OK: one end-to-end test checks 200 `{ status: "ok" }` without a token against the real database, and one checks the exact 503 `SERVICE_UNAVAILABLE` body of API-010 against an unreachable database (health.e2e-spec.ts:38-56).

### deploy/.env.example

- SEC-004 OK: every secret is left empty with a comment, and the file holds no production value (.env.example:12-24).
- AI-001 OK: the example lists `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`, which are required when `AI_PROVIDER=openrouter` (.env.example:7, 18-20).

### deploy/README.md

No rule applies.

### deploy/caseprompt.caddy

- SEC-001 OK: the shared Caddy is the only proxy in front of the API, and it overwrites `X-Forwarded-For` with `{remote_host}`, which fits `trust proxy` 1 in `api/src/app.setup.ts:22` (caseprompt.caddy:9-12).
- SEC-002 OK: the site is declared by its domain name, so Caddy serves it over HTTPS and redirects HTTP to HTTPS (caseprompt.caddy:6).
- API-001 OK: `/api/*` is sent to the API with the prefix kept (caseprompt.caddy:8-9).

### deploy/docker-compose.yml

- OPS-032 OK: Compose runs the API, PostgreSQL and a static front end server, with no proxy service of its own, behind the shared reverse proxy network (docker-compose.yml:18, 50, 65, 89-90).
- OPS-035 OK: PostgreSQL publishes no port and is attached only to the `internal: true` network, which only the API shares (docker-compose.yml:76-77, 92-93).
- OPS-034 OK: the API's Docker health check calls `/api/health` and passes only on a 2xx answer (docker-compose.yml:36-47).
- SEC-004 OK: secrets come from `.env` through `env_file` and interpolation, and `POSTGRES_PASSWORD` is required with `:?` (docker-compose.yml:24, 28, 71).
- SEC-001 WARNING: `caseprompt-api` is attached to the shared external `proxy` network, so any other project's container on that network can reach `caseprompt-api:3000` without going through Caddy and send its own `X-Forwarded-For`, which `trust proxy` 1 would accept for the rate limits of API-012 (docker-compose.yml:32-34).

### docs/SPEC.md

No rule applies.

### frontend/.dockerignore

- SEC-004 OK: `.env` and `.env.*` are excluded from the front end build context (frontend/.dockerignore:2-3).

### frontend/Dockerfile

- OPS-032 OK: the image builds the front end and serves the result with an unprivileged static nginx, with no proxying (frontend/Dockerfile:5-16).
- 0.1 OK: no configuration constant is set or hard-coded in the image (frontend/Dockerfile:1-17).

### frontend/nginx.conf

- SEC-001 OK: the server only serves static files and never proxies `/api`, so the shared Caddy stays the only hop in front of the API (frontend/nginx.conf:3-18).

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
