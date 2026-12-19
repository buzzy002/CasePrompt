Branch `ci/b3-base` compared as `origin/main...HEAD`, 3 files reviewed (`reviews/` left out). There are no uncommitted changes.

### .github/workflows/ci.yml

- OPS-031 OK: the `api` job runs on every `pull_request` with no paths or branches filter, and runs `npm ci`, `npx prisma generate`, `npx prisma migrate deploy`, `npm run lint`, `npm run build`, `npm test` and `npm run test:e2e` against a throwaway `postgres:17` service with a healthcheck (ci.yml:22-81).
- OPS-031 OK: the `front` job runs `npm ci`, `npm run lint`, `npm run build` and `npm test` in `frontend/`, which match the scripts in `frontend/package.json` (ci.yml:83-105).
- SEC-004 OK: `JWT_SECRET` is a new `openssl rand -base64 32` value on every run (44 characters, at least the 32 bytes `config.ts` requires), masked before it goes to `GITHUB_ENV`. `DATABASE_URL` points only at the runner's own service container, never the VPS (ci.yml:46-65).
- AI-001 OK: `AI_PROVIDER=fake` is set, so `loadConfig` starts without OpenRouter settings (ci.yml:48).
- 0.1 OK: the workflow sets no tunable constant and hard-codes none, so the API uses the config module's defaults.
- CASE-032 OK: there is no case file in `cases/` and no `case:check` command in `main` or in this PR, so CI has nothing to run yet. The comment rightly leaves this to its own workflow.
- OPS-032 WARNING: with `cancel-in-progress: false` on `push` to `main`, GitHub still cancels a run that is waiting in the same group when a newer one is queued. So with three quick merges, the middle run on `main` is cancelled, and the comment "a run on main is never cancelled" is not accurate. No deploy exists yet (B7), so no rule is broken, but a group that is unique per push run (for example `github.run_id` when the event is not `pull_request`) would avoid it (ci.yml:12-16).
- AI-072 WARNING: `api/prompts/investigation.txt` and `api/prompts/resolution.txt` have been in `main` since E3, and no workflow yet fails a PR that changes them without a matching `trap-results.json`. The gap was already in `main`, this PR does not create it, and B8 is planned to close it. But the header comment says case-check and trap-check "have their own workflows" when neither file exists yet (ci.yml:3-4).

### .github/workflows/spec-review.yml

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist, and the check step `node scripts/review.mjs check` with `REVIEW_BASE` is unchanged (spec-review.yml:30-33).
- OPS-038 WARNING: the job checks out the PR head commit (`ref: github.event.pull_request.head.sha`, spec-review.yml:20-23), but the workflow file comes from the merge ref and now needs `node-version-file: .nvmrc` (spec-review.yml:27). So once this is merged, any open PR whose branch was created before `.nvmrc` existed will fail `setup-node` until it is rebased on `main` or merges it. The failure blocks the merge rather than letting it through, so OPS-038 is not weakened, but the failure has nothing to do with the review itself.

### .nvmrc

- No rule applies. The value `26` still matches the devcontainer image tag `mcr.microsoft.com/devcontainers/typescript-node:26` (.devcontainer/devcontainer.json:3).

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
