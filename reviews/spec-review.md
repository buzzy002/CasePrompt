Uncommitted changes exist (api/README.md, api/package-lock.json, api/package.json). They are not part of this review.

Branch chore/p0-spec-review compared as `origin/main...HEAD`, 9 files reviewed.

### .claude/agents/spec-reviewer.md

- OPS-038 OK: the agent file exists at the path the spec names, and its front matter has the `model:` line that the CI check compares against (spec-reviewer.md:5).

### .claude/hooks/reviewer-bash-guard.mjs

- Section 0 OK: code, comments and deny messages are in English, and no configuration constant of 0.1 is used (reviewer-bash-guard.mjs:1-71).

### .github/workflows/spec-review.yml

- OPS-038 OK: the workflow exists, runs on every Pull Request with no paths filter, checks out the PR head with full history and runs `node scripts/review.mjs check` against `origin/<base_ref>` (spec-review.yml:6-8, 20-23, 30-33).
- OPS-031 OK (spec-review part): the `spec-review` check runs on every Pull Request and fails when the script exits non-zero (spec-review.yml:14-31).
- OPS-031 WARNING: this is the only workflow in the repository, so nothing in CI runs lint, build, unit tests (including the new `scripts/review.test.mjs` through the root `npm test`) or e2e tests on Pull Requests; the gap was already in `main` and a later step should add that CI (spec-review.yml:30).
- CASE-032 / AI-072 OK: neither `cases/` nor `api/prompts/` exists yet, so there is nothing for either check to run on.

### CLAUDE.md

No rule applies.

### package-lock.json

No rule applies.

### package.json

- Section 0 OK: English metadata, and the only script is the Vitest run for `scripts/` (package.json:1-12).

### scripts/review.mjs

- OPS-038 OK: the exempt set is exactly `docs/`, `cases/`, `.claude/`, `reviews/`, Markdown files, `scripts/review.mjs` and `.github/workflows/spec-review.yml` (review.mjs:23-33).
- OPS-038 OK: the changes hash covers file paths and added or removed lines only, without context, hunk headers or base blob ids, and leaves out `reviews/`, so a clean rebase keeps the same hash (review.mjs:41-61, 79-97).
- OPS-038 OK: `record` writes both `reviews/spec-review.md` and `reviews/spec-review.json`, with model, date, the three SHA-256 hashes, the three counts, and a verdict computed from the counts rather than taken from the report (review.mjs:149-173).
- OPS-038 OK: `check` fails when the JSON is missing or invalid, when any of the three hashes differs, when `model` differs from the agent's `model:` line, or when the verdict is not PASS once recomputed from the counts (review.mjs:181-211).
- Section 0 OK: everything is in English, and no configuration constant of 0.1 is hard-coded.

### scripts/review.test.mjs

- Section 0 OK: the tests are in English and named after the rule ID (`OPS-038: ...`), and each one works on its own temporary git repository (review.test.mjs:26-249).

### vitest.config.mjs

- Section 0 OK: the root Vitest run is limited to `scripts/**/*.test.mjs`, and the comment is in English (vitest.config.mjs:1-8).

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
