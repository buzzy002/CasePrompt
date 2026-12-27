Branch ci/b8-trap-check compared with `origin/main...HEAD`: 6 files reviewed. There are no uncommitted changes.

### .github/workflows/ci.yml

- OPS-031 OK: the only change is the header comment, which now names trap-check.yml as the workflow for the AI-072 check (ci.yml:4-5); the lint, build, unit and e2e jobs are unchanged.

### .github/workflows/trap-check.yml

- AI-072 OK: the workflow runs on every `pull_request` (opened, synchronize, reopened, edited) with no paths filter, so it reports on every PR as a required check must (trap-check.yml:8-11).
- AI-072 OK: it checks out the PR head with full history and runs `git diff --quiet "$BASE...HEAD" -- api/prompts/` against the merge base, so the hashes are taken from the files as they are in the PR, and a git error fails the check instead of skipping it (trap-check.yml:23-44).
- AI-072 OK: when `api/prompts/` changed, it runs `node api/scripts/check-traps.mjs`; a non-zero exit fails the PR (trap-check.yml:52-54).
- AI-070 OK: the job uses Node built-ins only, runs no `npm ci`, and never calls the model (trap-check.yml:51-54).
- OPS-031 OK: the trap-test check now has its own workflow, as OPS-031 lists.
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

### api/README.md

No rule applies.

### api/scripts/check-traps.d.mts

No rule applies.

### api/scripts/check-traps.mjs

- AI-072 OK: a missing `trap-results.json` returns a failure message, and so does invalid JSON (check-traps.mjs:23-31).
- AI-072 OK: for each of `investigation.txt`, `resolution.txt` and `traps.json`, the SHA-256 on disk is compared with `results.hashes[name]`; a missing file and a different hash each get their own message (check-traps.mjs:33-43).
- AI-072 OK: any test whose `passed` is not exactly `true` fails, and so does an empty or missing `tests` list (check-traps.mjs:45-57).
- AI-071 OK: the hashing is imported from `trap-hash.mjs`, which `prompts-trap.ts` also uses to write `hashes` keyed by file name, so the two formats match; the trap script itself is never imported (check-traps.mjs:13).
- Section 0 OK: messages and comments are in English, and no configuration constant of 0.1 is used or hard-coded.
- AI-072 WARNING: the hashed files are the fixed list `HASHED_FILES` from trap-hash.mjs, not a glob of `api/prompts/*.txt`, so a third template added under `api/prompts/` would not be checked (check-traps.mjs:34).
- AI-071 WARNING: the check does not cross-check the trap names in `tests` against `traps.json`, so a failing entry removed by hand from `trap-results.json` would pass, even though `traps.json`'s hash still matches (check-traps.mjs:46-57).

### api/scripts/check-traps.spec.ts

- AI-072 OK: tests on temporary directories cover all four required cases: fresh results pass (spec:55-58), any one of the three hashed files changed fails (spec:60-68), `passed: false` fails (spec:70-77) and a missing results file fails (spec:79-84). They also cover a missing template, malformed results, and the command's exit code and stderr lines (spec:86-110).
- AI-070 OK: a test checks that the script imports only `node:` built-ins and `./trap-hash.mjs`, so it cannot reach the model (spec:112-120).
- Section 0 / conventions OK: the test names cite rule IDs and use Vitest; the file sits under `api/`, where `**/*.spec.ts` picks it up.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
