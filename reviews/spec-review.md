Branch `ci/b3-base` compared with `origin/main...HEAD`. 1 file reviewed (`reviews/` left out). There are no uncommitted changes.

### .github/workflows/ci.yml

- OPS-031 OK: the workflow runs on every `pull_request` and on `push` to `main`, and any step that fails fails its job (ci.yml:7-10).
- OPS-031 OK: the `api` job runs `npm ci`, `prisma generate`, `prisma migrate deploy`, then `npm run lint`, `npm run build`, `npm test` and `npm run test:e2e` in `api/`. These match the scripts in `api/package.json` (ci.yml:76-90).
- OPS-031 OK: the `front` job runs `npm ci`, `npm run lint`, `npm run build` and `npm test` in `frontend/`. These match `frontend/package.json`, and `frontend/src/api/client.spec.ts` exists, so `vitest run` has tests to run (ci.yml:116-122).
- SEC-004 OK: `JWT_SECRET` is a new random value on every run, masked in the logs. `openssl rand -base64 32` gives 44 bytes, which passes the 32-byte minimum in `api/src/config/config.ts:86`. `DATABASE_URL` and `AI_PROVIDER` are set in the job environment, so all three variables the config module requires are present (ci.yml:45-48, 69-74).
- AI-001 / AI-003 OK: `AI_PROVIDER=fake` is a value the config module accepts, and no OpenRouter key or model is in the file (ci.yml:47).
- 0.1 OK: the workflow sets none of the section 0.1 constants, so the config module's defaults apply and nothing is hard-coded (ci.yml:45-48).
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist (they are already on `main`).
- OPS-031 WARNING: the concurrency group is `ci-${{ github.head_ref || github.ref }}`, which is only the branch name. Two Pull Requests from different forks with the same branch name would cancel each other's runs. No rule is broken. `github.event.pull_request.number || github.ref` would avoid this (ci.yml:14).

Rules not reviewed in this step:
- CASE-032: `cases/` does not exist on `main` and there is no `case:check` script yet. B4 adds its own workflow file.
- AI-072: there is no `api/prompts/traps.json`, no trap script and no `trap-results.json` yet. B8 adds its own workflow file.
- OPS-030: branch protection is a GitHub setting, checked by hand (OPS-037).

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
