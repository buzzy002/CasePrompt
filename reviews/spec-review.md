Branch `ci/b5-spec-review` compared as `origin/main...HEAD`: 2 files reviewed (`scripts/review.mjs`, `scripts/review.test.mjs`). There are no uncommitted changes.

### scripts/review.mjs

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist, which is all OPS-037 asks the agent to check for this rule.
- OPS-038 OK: `record` writes `reviews/spec-review.md` and `reviews/spec-review.json`, and the JSON holds model, date, `diffSha256`, `specSha256`, `agentSha256`, the three counts and a verdict recomputed from the counts (review.mjs:172-196).
- OPS-038 OK: `check` exits 1 when the JSON is missing or invalid, when any of the three hashes differs, when `model` differs from the agent file's `model:` line, or when the verdict is not PASS, either as written or as recomputed (review.mjs:199-237, 249-250).
- OPS-038 OK: the exempt set is exactly `docs/`, `cases/`, `.claude/`, `reviews/`, `*.md`, `scripts/review.mjs` and `.github/workflows/spec-review.yml`, and a Pull Request where every changed file is exempt passes with a message (review.mjs:39-49, 200-203).
- OPS-038 OK: the changes hash leaves out `reviews/`, hunk headers, context lines, modes and the blob ids of text files. It keeps paths and added and removed lines, fixes the diff options against local git configuration, and hashes raw bytes through latin1, so a clean rebase keeps the hash (review.mjs:52-66, 72-94, 112-120).
- OPS-038 OK: the algorithm is documented at the top of the file and matches the code, including the halving of the `diff --git` path, which is valid because `--no-renames` and `--no-prefix` make both halves identical (review.mjs:10-24, 80-82).
- OPS-038 WARNING: the new code drops `\ No newline at end of file` markers (review.mjs:86), so a change made after the review that only adds or removes the final newline of an already changed line keeps the same `diffSha256`, and `check` cannot see it.
- Section 0 OK: code, comments and messages are in English, and no length or enum rule applies to this script.
- 0.1 OK: the script reads no configuration constant of section 0.1.

### scripts/review.test.mjs

- OPS-038 OK: tests run on a temporary git repository and cover every case the step asks for: rebase keeps the hash (review.test.mjs:296), edited code (186), edited spec or agent file (197-209), exempt-only Pull Request (156), wrong model (263) and PASS reported with 1 blocker or 1 missing test (275-287).
- OPS-038 OK: added tests check the documented algorithm end to end, including the `reviews/` exclusion (226-233), check that local git configuration does not change the hash (235-252), check byte-level hashing (254-261), and check that a spec change on main followed by a rebase is detected (211-224).
- Section 0 OK: tests are in English, named after the rule ID and written with Vitest.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
