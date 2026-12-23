Branch feat/b4-case-check compared as `origin/main...HEAD`: 17 files reviewed (`reviews/` left out). There are no uncommitted changes.

### .github/workflows/case-check.yml

- CASE-032 OK: runs on every `pull_request` with no paths filter, runs `npm ci` then `npm run case:check` in `api/`, and passes when there is no case file (case-check.yml:7-8, 35-37).
- OPS-031 OK: `case:check` runs in CI on every Pull Request, and the stale-schema check (CASE-002) is part of the same command (case-check.yml:37).

### .github/workflows/ci.yml

- OPS-031 OK: only the header comment changed, to point to case-check.yml; the lint, build, test and e2e steps are unchanged (ci.yml:1-5).

### api/README.md

- No rule applies.

### api/package-lock.json

- No rule applies.

### api/package.json

- CASE-030 OK: the `case:check` script runs the database-free checker with tsx (package.json:28).
- CASE-002 OK: the `case:schema` script generates `cases/case.schema.json` (package.json:29).
- CASE-012 OK: `jsonc-parser` is a direct runtime dependency, used for the raw-text duplicate-key check (package.json:41).

### api/scripts/case-check.ts

- CASE-030 OK: `npm run case:check -- <file...>` passes the arguments to `runCaseCheck`, imports no Prisma client and sets a non-zero exit code on errors (case-check.ts:4-6).
- CASE-022 OK: the command passes no images folder, so it always uses `cases/images/` (case-check.ts:6, case-files.ts:94,115).

### api/scripts/case-schema.ts

- CASE-002 OK: `cases/case.schema.json` is written only from `caseJsonSchema()`, which is generated from the Zod schema and never written by hand (case-schema.ts:8).

### api/src/cases/case-files.spec.ts

- CASE-001 OK: tests cover the file listing (schema file and subfolders left out), the file name equal to the id, and files that are missing, not JSON or not UTF-8 (case-files.spec.ts:63, 122, 132).
- CASE-002 OK: tests cover a missing or stale `case.schema.json`, and check that the committed file is up to date (case-files.spec.ts:178, 193).
- CASE-012 OK: tests check that duplicates are reported first with the file's other errors, and that comments and trailing commas are still refused (case-files.spec.ts:151, 166).
- CASE-030, CASE-031 OK: tests cover no case file at all, no arguments versus given files, the `<file>: <path>: <message>` format and the non-zero exit (case-files.spec.ts:76-120).

### api/src/cases/case-files.ts

- CASE-001 OK: case files are every `cases/*.json` except `case.schema.json`, with no subfolders; the file is decoded as strict UTF-8 and its name must equal `<id>.json` (case-files.ts:23-36, 47, 59-65).
- CASE-012 OK: the file is parsed with strict `JSON.parse` first, which refuses comments and trailing commas, then duplicate-key errors come before the other errors (case-files.ts:49, 55-58).
- CASE-002 OK: the command fails when the committed JSON Schema is missing or differs from the generated one (case-files.ts:70-77, 105-110).
- CASE-022 OK: the images folder is always `<casesDir>/images`, and only tests set `casesDir` (case-files.ts:80-81, 115).
- CASE-031 OK: every error of every file is printed as `<file>: <path>: <message>`, and the exit code is 1 when there is at least one error (case-files.ts:100-128).

### api/src/cases/case-patterns.ts

- CASE-011 OK: `ENTRY_ID` is exactly `^[a-z][a-z0-9_]{0,49}$` (case-patterns.ts:11).
- CASE-003 / section 0 OK: the case-id and image patterns of 2.3 are only exported now, and `isCaseId` counts the length in code points (case-patterns.ts:4-8, 15).

### api/src/cases/case.schema.ts

- CASE-002 OK: the single Zod definition, with `$schema` required as the literal `"./case.schema.json"`, and the JSON Schema generated with `z.toJSONSchema` (case.schema.ts:132, 166-169).
- CASE-010 OK: `strictObject` at every level, `$schema` is the only extra top-level key, the defaults match 2.3 (`details`, the id lists, `evidence`), and the entry counts are 1–30 / 1–30 / 2–10 (case.schema.ts:83-157).
- CASE-010 OK: `meaning` is required when `evidence` is true, through a refinement that still runs next to other errors (case.schema.ts:99-110).
- Section 0 OK: every text limit goes through the code-point `text()` helper after trimming, never through Zod's string `.min()` or `.max()` (case.schema.ts:22-23).
- CASE-011 OK: dictionary keys and the ids in lists are checked against `ENTRY_ID`, and duplicates in id lists are reported (case.schema.ts:29-46, 53-81).
- CASE-003 OK: image fields must be a bare file name matching the 2.3 pattern (case.schema.ts:26).
- Section 0 (capitals) OK: `DEFENCE` | `PROSECUTION` and `WIN` | `MIXED` | `LOSS` (case.schema.ts:120, 137).

### api/src/cases/case.validate.spec.ts

- CASE-031 OK: one test checks that a file with three different errors (schema, reference, game design) reports all three, and others check that errors are not hidden and that paths are formatted correctly (case.validate.spec.ts:54-105).
- CASE-002, CASE-003, CASE-010, CASE-011 OK: each rule has tests built on minimal broken variants of the test fixture (case.validate.spec.ts:109-420).
- CASE-012 OK: tests cover a duplicate id, a duplicate field at any level, and the same key in two different objects being valid (case.validate.spec.ts:431-463).
- CASE-020 to CASE-029 OK: each rule has its own test on a minimal broken fixture (case.validate.spec.ts:467-615).

### api/src/cases/case.validate.ts

- CASE-012 OK: duplicate keys are found on the raw text through the `parseTree` syntax tree, at any depth, and reported as `<path>: duplicate key` (case.validate.ts:39-67).
- CASE-031 OK: `validateCase` returns schema errors and then every rule error, never stops at the first one, and formats paths like `actions.open_chest.requires[0]` (case.validate.ts:20-32, 75-86).
- CASE-010 OK: each unknown key gets its own `Unknown field.` error (case.validate.ts:89-102).
- CASE-011 OK: an id used in two dictionaries is reported, and the `__proto__` key that Zod drops is caught (case.validate.ts:217-238).
- CASE-020 OK: unknown ids in `requires` and an action requiring itself are reported (case.validate.ts:259-275).
- CASE-021 OK: `requires_items`, `helped_by`, `gives` and the endings' `requires_items` must name items of the case (case.validate.ts:278-298).
- CASE-022 OK: images are checked in the `imagesDir` parameter, and only names that match the pattern reach the disk (case.validate.ts:304-329).
- CASE-023 OK: a fixed-point marking from nothing done and nothing owned, so cycles are reported as unreachable (case.validate.ts:336-371).
- CASE-024 to CASE-029 OK: each rule is implemented as the spec states it; CASE-029 compares `requires_items` as a set (case.validate.ts:374-472).

### api/test/factories/case-file.ts

- CASE-002 OK: the hand-written stub types are replaced by the type inferred from the Zod schema, and the fixture stays outside `cases/` (case-file.ts:5-12).

### cases/case.schema.json

- CASE-002 OK: generated output that matches `caseJsonSchema()`, which a test confirms (case-files.spec.ts:193).

### cases/images/.gitkeep

- CASE-003 OK: creates the `cases/images/` folder.

### docs/SPEC.md

- No rule applies.

Repository checks: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist (OPS-038 OK). None of the rules that require a test (ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024, OPS-003) covers code touched by this Pull Request.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
