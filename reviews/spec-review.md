Compared feat/n19-inspect-items, `origin/dev...HEAD` (HEAD = b6133a49cdfdc1f5e4d7cc1ea3b6dcefce62448e, base 1977d44), 36 files reviewed, `reviews/` left out. The worktree has no uncommitted changes.

I found no blockers, missing tests or warnings, so the verdict is PASS. Two things about how I checked: the Grep and Glob tools were not available in this session, so I searched the code by reading files and using `git show <sha>:<dir>` listings. I did not run lint, build, unit or e2e tests, because the reviewer role allows only git read commands.

### api/prisma/migrations/20270102104836_item_description_image/migration.sql

- DATA-001 OK: the schema change ships with its own committed migration, which adds the two nullable columns to "Item" (migration.sql:2-3).
- DATA-015 OK: `description TEXT` and `image TEXT` are nullable, matching `String?` (migration.sql:2-3).

### api/prisma/schema.prisma

- DATA-015 OK: `Item` gains `description String?` and `image String?`, with the names, types and optionality of 7.7 (schema.prisma:114-115).
- DATA-002 OK: no enum is added or changed (schema.prisma:114-115).

### api/prompts/investigation.txt

- AI-018 OK: the template says that the text after "| the player sees:" is known to the player, unlike the meaning, and must never be contradicted (investigation.txt:26).
- AI-011 OK: no placeholder is added or removed, so `items_owned` still carries the description (investigation.txt:27).

### api/prompts/resolution.txt

- AI-018 OK: the template says that the "| the player sees:" part is known to the player (resolution.txt:22).
- AI-018 OK: rule 5 says that a detail written after "the player sees:" is part of the item, so it counts for AI-033 (resolution.txt:42).
- AI-011 OK: the placeholder set is unchanged (resolution.txt:23).

### api/prompts/trap-results.json

- AI-071 OK: the file records a new date, the model, and fresh SHA-256 hashes of both templates and of `traps.json` (trap-results.json:2-8).
- AI-072 OK: every test has `passed: true`, and the template hashes were updated along with the template change (trap-results.json:18-98).

### api/src/ai/prompt.renderer.spec.ts

- AI-018 OK: one test checks that the description is at the end of the item's line with its line breaks turned into spaces (prompt.renderer.spec.ts:109-123).
- AI-021 / AI-031 OK: one test checks that the description of an item not owned is in neither prompt (prompt.renderer.spec.ts:125-135).

### api/src/ai/prompt.renderer.ts

- AI-018 OK: `itemLine` adds ` | the player sees: <description>` after the name and meaning, with every line break replaced by a space (prompt.renderer.ts:154-160).
- AI-018 OK: the same `itemLine` builds `items_owned` in both prompts (prompt.renderer.ts:61, 97).
- AI-021 / AI-031 / ENG-025 OK: descriptions come only from `ownedItems`, so items not owned never reach the prompt (prompt.renderer.ts:143-147).
- AI-015 OK: owned items stay sorted by id (prompt.renderer.ts:144).

### api/src/cases/case.loader.ts

- CASE-046 OK: `description` and `image` are written to the Item row, or null when absent (case.loader.ts:379-380).
- CASE-034 OK: `forbiddenChanges` does not refuse adding, changing or removing the new fields, which the notes of chapter 7 allow (case.loader.ts:290-298).
- CASE-033 OK: the new fields are written inside the same `writeCase` transaction (case.loader.ts:374-391).

### api/src/cases/case.schema.ts

- CASE-046 OK: `description` is an optional `limitedText(1000)`, counted in code points after trimming by `text()`; `image` is optional with the `scene.image` pattern (case.schema.ts:99-100).
- CASE-010 OK: the item schema is still a `strictObject`, so unknown fields are still errors (case.schema.ts:94).
- CASE-002 OK: the format is still defined once, in Zod (case.schema.ts:93-120).

### api/src/cases/case.validate.spec.ts

- CASE-046 OK: tests cover the 1000-character limit, optional fields, a blank description and a path as image (case.validate.spec.ts:231-235, 366-381).
- CASE-022 OK: a test checks that an item image missing from the folder is reported at `items.key.image` (case.validate.spec.ts:537-540).

### api/src/cases/case.validate.ts

- CASE-022 OK: `checkImages` now also checks every item `image` against the images folder passed as a parameter (case.validate.ts:305-316).
- CASE-031 OK: each missing item image is reported with its own path, `items.<id>.image` (case.validate.ts:313).
- CASE-003 OK: a name that is not a plain file name is left to the schema and never reaches the disk (case.validate.ts:316-318).

### api/src/engine/types.ts

- CASE-046 / DATA-004 OK: `ItemData` gains readonly `description` and `image`, nullable like the database columns (types.ts:28-30).
- ENG-001 to ENG-007 OK: the invariant suite exists (api/src/engine/invariants.spec.ts, simulation.spec.ts), and the new fields change no state.

### api/src/games/game-state.repository.ts

- AI-018 OK: `loadCaseData` maps `description` and `image` from the Item row, so the prompt and `itemsGained` receive them (game-state.repository.ts:121-122).
- ENG-061 OK: the result is still used only on the server and by the mappers, which act as an allowlist (game-state.repository.ts:61-66).

### api/src/games/game-view.repository.ts

- API-063 OK: the evidence-file query selects `description` and `image` of owned items only, never `meaning` (game-view.repository.ts:37-45).
- API-004 OK: the rows go through `toGameView`, never straight to the response (game-view.repository.ts:34-46).

### api/src/games/mappers.spec.ts

- API-063 OK: the tests check the exact `ItemView` with `description` and `image`, null when absent, in both GameView and TurnResult (mappers.spec.ts:127-147, 352-366).
- ENG-061 OK: the fixtures keep `meaning` and the expected views leave it out (mappers.spec.ts:50, 74).

### api/src/games/mappers.ts

- API-063 OK: `ItemView` gains `description` and `image`, each `string | null` (mappers.ts:30-36).
- API-004 / ENG-061 OK: `toItemView` copies the fields one by one and still never copies `meaning` (mappers.ts:101-116).
- ENG-090 OK: the evidence-file order is unchanged: time gained, then id (mappers.ts:154-158).

### api/src/images/images.controller.ts

- API-041 (amended by 7.7) OK: the route also serves file names referenced as an item `image` (images.controller.ts:51-60).
- API-041 / API-005 OK: the image pattern is still checked before any disk access, and unreferenced or missing files give 404 `NOT_FOUND` (images.controller.ts:48-72).
- API-010 / API-011 OK: errors are still `AppException('NOT_FOUND')` (images.controller.ts:26-28).
- API-041 neutral names OK: no case file references an item image yet, so no file name reveals anything (cases/professor-bernaise.json).

### api/test/case-load.e2e-spec.ts

- CASE-034 / CASE-046 OK: an e2e test adds, changes and removes descriptions and images on a case that has a game, and checks the stored rows (case-load.e2e-spec.ts:395-438).

### api/test/factories/case-data.ts

- CASE-046 OK: the test factories map `description` (trimmed) and `image` like the loader does (case-data.ts:67-68, 124-125).

### api/test/factories/case.ts

- CASE-022 / CASE-003 OK: the fixture check also covers item images (case.ts:48-61).
- CASE-046 OK: `createCase` writes `description` trimmed and `image` (case.ts:139-140).

### api/test/fixtures/test-case.json

- CASE-001 OK: this is a test fixture, not a case file; it gains descriptions, one with a line break (test-case.json:50-51).

### api/test/games.e2e-spec.ts

- ENG-061 OK: `expectNoDescription` checks that `GET /api/cases` and `GET /api/games` send no description (games.e2e-spec.ts:187-196, 278, 598).
- API-041 OK: an e2e test checks that an unreferenced image gives 404 and that an item image is served once referenced (games.e2e-spec.ts:350-365).
- API-063 OK: the GameView evidence file is checked with `description` and `image` (games.e2e-spec.ts:652-672).

### api/test/investigation-turn.e2e-spec.ts

- API-063 / ENG-060 OK: `itemsGained` is checked with `description` and `image` against a real database (investigation-turn.e2e-spec.ts:244-259).

### api/test/turn-guard.e2e-spec.ts

- API-063 OK: the early-resolution GameView evidence file includes `description` and `image` (turn-guard.e2e-spec.ts:175-190).

### cases/case.schema.json

- CASE-002 OK: the generated JSON Schema gains `description` (1-1000) and `image` (the `scene.image` pattern), matching the Zod schema (case.schema.json:202-210).

### cases/professor-bernaise.json

- CASE-046 OK: items gain descriptions (what one sees), and the meanings stay separate and secret (professor-bernaise.json:93-178).
- CASE-034 OK: only texts change (one action `result`, new descriptions), which is allowed when the case has games (professor-bernaise.json:64).
- Section 0 OK: every new text is in English.

### docs/SPEC.md

- Chapter 7 OK: the PR builds step N19 and sets section 7.7 from *planned* to *in force* (SPEC.md:1134).

### frontend/src/api/mock/data.ts

- API-063 OK: the mock `ItemView` has `description` and `image` (data.ts:115-116).

### frontend/src/api/mock/endpoints.mock.spec.ts

- API-063 OK: the mock turn is checked with the new `ItemView` fields (endpoints.mock.spec.ts:125-131).

### frontend/src/api/types.ts

- API-063 OK: the front-end `ItemView` gains `description: string | null` and `image: string | null` (types.ts:45-47).

### frontend/src/components/game/CourtHeader.vue

- ENG-063 / 0.1 OK: only the minimum image height changes, with no hard-coded configuration value or colour (CourtHeader.vue:18).

### frontend/src/components/game/EvidenceFile.spec.ts

- API-063 OK: the tests check that an item with a description or image opens with a magnifying glass, that one with neither does not, and that one item is open at a time (EvidenceFile.spec.ts:70-109).
- API-063 OK: the API module is mocked with only `imageUrl`, so opening an item provably makes no API call (EvidenceFile.spec.ts:8-11).
- API-052 OK: a test checks that a description containing `<b>` is rendered as text (EvidenceFile.spec.ts:121-129).

### frontend/src/components/game/EvidenceFile.vue

- API-063 OK: `canOpen` makes only items with a description or image into buttons with the magnifying glass; the others are plain lines with no icon (EvidenceFile.vue:23-25, 76-117).
- API-063 OK: opening toggles local state and loads only the image through `api.imageUrl`, with no API or model call and no turn used (EvidenceFile.vue:28-35, 128-132).
- API-052 / ENG-062 OK: item names and descriptions are rendered with `{{ }}`, with no `v-html` (EvidenceFile.vue:97, 133-138).
- ENG-090 OK: items stay in the order received; `meaning` is neither shown nor typed (EvidenceFile.vue:8, 73).
- 0.1 OK: no configuration value is hard-coded; colours are theme classes (`text-stamp`, `bg-kraft`, `border-kraft-dark`, `hover:bg-paper-edge`, `text-noir`) (EvidenceFile.vue:80, 92, 106, 125).

### frontend/src/components/game/SceneHeader.vue

- ENG-063 OK: the player still sees only `scene.image`, the title and the intro; only the minimum height changes (SceneHeader.vue:21).

### frontend/src/views/GameView.spec.ts

- API-063 OK: the fixtures use the full `ItemView` through an `item()` helper (GameView.spec.ts:55-57).

### frontend/src/views/GameView.vue

- ENG-063 / 0.1 OK: only layout classes change; no configuration value, plan text or colour is hard-coded (GameView.vue:200-226).
- API-052 OK: no `v-html` is added (GameView.vue:200-226).

### OPS-038

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
