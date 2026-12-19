I reviewed 3 files on branch `ci/b3-base` against `origin/main...HEAD`. There are no uncommitted changes. I found no blockers, no missing tests and 3 warnings, so the verdict is PASS. All three warnings are gaps that already exist in `main`, not problems this PR introduces.

### .github/workflows/ci.yml

- OPS-031 OK: the workflow runs on every `pull_request` with no paths filter (ci.yml:8-11). The `api` job runs `npm ci`, `prisma generate`, `prisma migrate deploy`, `npm run lint`, `npm run build`, `npm test` and `npm run test:e2e` (ci.yml:70-84). The `front` job runs `npm ci`, lint, build and `npm test` (ci.yml:102-108). These scripts exist in `api/package.json` and `frontend/package.json`, and the front has a test file (`frontend/src/api/client.spec.ts`).
- OPS-031 OK: the jobs are named `api` and `front` (ci.yml:26, ci.yml:87), so they can be made required status checks. Branch protection itself (OPS-030) is set by hand and is not reviewed here.
- OPS-031 WARNING: the repository-root unit tests of `scripts/` (root `package.json`, `vitest run`) are not run by any job (ci.yml:24). A change that breaks those tests would pass CI, though `spec-review` would probably catch a broken `review.mjs`.
- SEC-004 OK: `JWT_SECRET` is generated fresh each run with `openssl rand -base64 32` (44 characters, above `MIN_JWT_SECRET_BYTES` = 32 in `api/src/config/config.ts:52`) and masked before it goes into `GITHUB_ENV` (ci.yml:63-68). `DATABASE_URL`, `AI_PROVIDER=fake` and `NODE_ENV=test` come from the environment, and no production value is committed (ci.yml:49-52).
- SEC-008 OK: the generated secret is masked with `::add-mask::`, so it cannot appear in the job log (ci.yml:67).
- 0.1 OK: the workflow hard-codes none of the section 0.1 constants. The API reads its configuration only through `loadConfig`, which accepts `NODE_ENV=test` and `AI_PROVIDER=fake` (config.ts:81, config.ts:90).
- CASE-032 WARNING: CI does not run `case:check` (ci.yml:3-5). Neither the `case:check` command nor a `cases/` directory exists in `main` yet, so nothing can run today. The comment says it comes in B4.
- AI-072 WARNING: CI has no trap-test check (ci.yml:3-5), but `api/prompts/investigation.txt` and `resolution.txt` already exist in `main`. Until B8 lands, a Pull Request that changes a template would not be blocked by CI, so reviewers have to refuse such changes by hand. This gap already exists in `main`.

### .github/workflows/spec-review.yml

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist. This PR only swaps the hard-coded `node-version: 26` for `node-version-file: .nvmrc` (spec-review.yml:25-27). `.nvmrc` exists at the checked-out head commit, and the `review.mjs check` step is unchanged (spec-review.yml:30-33).
- OPS-031 OK: `spec-review` still runs on every Pull Request with no paths filter (spec-review.yml:6-8).

### .nvmrc

- No rule applies. For information: its value `26` matches the devcontainer image tag `mcr.microsoft.com/devcontainers/typescript-node:26` (`/home/buzzy/Projects/CasePrompt/.devcontainer/devcontainer.json:3`).

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
