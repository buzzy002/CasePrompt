Branch feat/n19-inspect-items compared as origin/dev...435ba79bcdc366a2f5339cd40178d75cd24a5b97 (origin/dev...HEAD), 33 files reviewed (reviews/ excluded).

The hook blocks `git -C`, so I could not run `git diff HEAD --stat` inside the worktree to look for uncommitted changes. I ran the diffs on the commit SHA from the main repository, which shares the object store. I read the files in the worktree, and they match the committed hunks.

### api/prisma/migrations/20270102104836_item_description_image/migration.sql

- DATA-001 OK: the schema change ships with its own migration in the same Pull Request, and the migration only adds two nullable columns to "Item" (migration.sql:2-3).
- DATA-015 OK: it adds `description TEXT` and `image TEXT`, both nullable (migration.sql:2-3).

### api/prisma/schema.prisma

- DATA-015 OK: `Item` gains `description String?` and `image String?`, with the names, types and optionality of 7.7 (schema.prisma:114-115).
- DATA-001 OK: the schema stays the only definition and is matched by the migration above.

### api/prompts/investigation.txt

- AI-018 OK: the template says that what comes after "| the player sees:" is known to the player, unlike the secret meaning (investigation.txt:26).
- AI-011 OK: no placeholder is added or removed.
- AI-072 OK: the template change comes with a refreshed trap-results.json (see that file below).

### api/prompts/resolution.txt

- AI-018 OK: the template says that the "| the player sees:" part is known to the player (resolution.txt:22), and that a detail written there is part of the item for the evidence rule (resolution.txt:42).
- AI-011 OK: no placeholder is added or removed.

### api/prompts/trap-results.json

- AI-071 OK: it has a new date and new hashes for both templates, with traps.json unchanged; CI checks the hashes against the files and the `passed` flags (AI-072).

### api/src/ai/prompt.renderer.spec.ts

- AI-018 OK: a test checks that the line ends with ` | the player sees: <description>` and that line breaks become single spaces (prompt.renderer.spec.ts:109-123).
- AI-021 OK: a test checks that the description of an item not owned is in neither prompt (prompt.renderer.spec.ts:125-135).

### api/src/ai/prompt.renderer.ts

- AI-018 OK: `itemLine` adds ` | the player sees: <description>` after the name and meaning, with line breaks replaced by spaces, and both prompts use it for `items_owned` (prompt.renderer.ts:154-160, 61, 97).
- AI-015 OK: an item without a description keeps its old line (`<name>: <meaning>` or `<name>`), still sorted by id (prompt.renderer.ts:143-147).
- AI-021 OK: descriptions come only from `ownedItems`, so items not owned never reach the investigation prompt (prompt.renderer.ts:61).
- AI-031 OK: the resolution prompt uses the same owned-items filter (prompt.renderer.ts:88, 97).

### api/src/cases/case.loader.ts

- CASE-034 OK: description and image are written as plain data and are not in `forbiddenChanges`, so a case with games can add, change or remove them, as the notes of chapter 7 allow (case.loader.ts:379-380, 290-298).
- CASE-033 OK: the new fields are written inside the existing import transaction (case.loader.ts:374-391).
- DATA-024 OK: no new relation is added.

### api/src/cases/case.schema.ts

- CASE-046 OK: `description` is an optional trimmed text of 1 to 1000 code points, and `image` uses the pattern of `scene.image` (case.schema.ts:99-100).
- CASE-010 OK: the item object is still a `strictObject`, so unknown fields are still refused (case.schema.ts:94).
- CASE-002 OK: the JSON Schema is regenerated from this Zod schema (see cases/case.schema.json).
- Section 0 OK: lengths go through the shared `text` helper, which counts code points after trimming (case.schema.ts:22-23).

### api/src/cases/case.validate.spec.ts

- CASE-046 OK: tests cover the 1000-character limit, that both fields are optional, that a blank description is refused, and that a path is refused as an image name (case.validate.spec.ts:231-235, 366-381).
- CASE-022 OK: a test checks that a missing item image is reported with its path (case.validate.spec.ts:537-540).

### api/src/cases/case.validate.ts

- CASE-022 OK: `checkImages` also checks every item's `image` against the images folder, which is passed as a parameter (case.validate.ts:304-323).
- CASE-031 OK: each missing image is reported with its path `items.<id>.image`, together with the other errors (case.validate.ts:312-320).

### api/src/engine/types.ts

- CASE-035 OK: `ItemData` gains read-only `description` and `image`, with no change to how items are keyed (types.ts:28-30).

### api/src/games/game-state.repository.ts

- DATA-004 OK: the case data read for a turn now includes the two new item columns, and the game state mapping does not change (game-state.repository.ts:121-122).
- DATA-005 OK: how items are read and checked against the game's case does not change.

### api/src/games/game-view.repository.ts

- ENG-061 OK: it selects only `code`, `name`, `evidence`, `description` and `image` of owned items, never `meaning` (game-view.repository.ts:37-45).
- API-004 OK: the rows go through `toGameView` before they leave the handler.

### api/src/games/mappers.spec.ts

- API-063 OK: tests check the exact `ItemView` with `description` and `image`, and `null` when absent, in both `GameView` and `TurnResult` (mappers.spec.ts:126-148, 351-366).

### api/src/games/mappers.ts

- API-063 OK: `ItemView` gains `description` and `image`, each `string | null` (mappers.ts:30-36).
- API-004 OK: `toItemView` builds the object field by field and never copies `meaning` (mappers.ts:101-116).
- ENG-061 OK: items reach `ItemView` only through the evidence file (owned items) and `itemsGained` (gained items) (mappers.ts:169, 237).

### api/src/images/images.controller.ts

- API-041 OK (as amended by 7.7): the route also serves a name referenced as an item `image`, still after the pattern check and before any disk access (images.controller.ts:48-60).
- API-005 OK: a malformed, unreferenced or missing name still gives 404 `NOT_FOUND` (images.controller.ts:26-28, 61-72).
- SEC-007 OK: the route is still declared `@Public()` (images.controller.ts:44).

### api/test/case-load.e2e-spec.ts

- CASE-034 OK: a test adds, changes and removes description and image while a game exists, and checks the rows are updated in place (case-load.e2e-spec.ts:395-438).

### api/test/factories/case-data.ts

- No rule applies beyond section 0: the test factory trims `description` like the loader does (case-data.ts:124-125).

### api/test/factories/case.ts

- CASE-022 OK: the fixture check also requires item images to exist, with the same pattern check first (case.ts:48-61).

### api/test/fixtures/test-case.json

- CASE-001 OK: it is a test fixture, not a case file, and its new descriptions are in English.

### api/test/games.e2e-spec.ts

- ENG-061 OK: `expectNoDescription` checks that no item description reaches `GET /api/cases` or `GET /api/games` (games.e2e-spec.ts:188-196, 278, 598).
- API-041 OK: a test checks that an item image is 404 before it is referenced and 200 `image/png` after (games.e2e-spec.ts:350-365).
- API-063 OK: the exact `GameView` expectation includes `description` and `image` for owned items only (games.e2e-spec.ts:651-673).

### api/test/investigation-turn.e2e-spec.ts

- API-063 OK: `itemsGained` is checked with `description` and `image` (investigation-turn.e2e-spec.ts:244-259).

### api/test/turn-guard.e2e-spec.ts

- API-063 OK: the early-resolution `GameView` is checked with the new item fields (turn-guard.e2e-spec.ts:175-190).

### cases/case.schema.json

- CASE-002 OK: the generated item schema gains `description` (1 to 1000) and `image` (the image pattern), matching the Zod schema (case.schema.json:201-209).

### cases/professor-bernaise.json

- CASE-046 OK: every item gains a `description` in English of at most 1000 characters, and no `image` is added, so no item image name can give anything away (the API-041 amendment).
- ENG-061 OK: the secret `meaning` texts stay separate from the visible descriptions, and the names of the students moved from the action `result` to the `student_list` description, which is visible only once owned.

### docs/SPEC.md

- Chapter 7 OK: the branch and commits build N19 and set section 7.7 to *in force* (SPEC.md:1134).

### frontend/src/api/mock/data.ts

- API-063 OK: the mock `ItemView` has `description` and `image: null` (data.ts:115-116).

### frontend/src/api/mock/endpoints.mock.spec.ts

- API-063 OK: the mock test expects the new fields in `itemsGained` (endpoints.mock.spec.ts:124-131).

### frontend/src/api/types.ts

- API-063 OK: the front-end `ItemView` gains `description: string | null` and `image: string | null` (types.ts:45-47).

### frontend/src/components/game/EvidenceFile.spec.ts

- API-063 OK: tests check that an item with a description or an image is a button with a magnifying glass and an item with neither is not, that one item opens at a time, and that the only API function mocked is `imageUrl` (EvidenceFile.spec.ts:69-107).
- API-052 OK: a test checks that a description holding `<b>` is rendered as text, with its line breaks kept (EvidenceFile.spec.ts:109-118).

### frontend/src/components/game/EvidenceFile.vue

- API-063 OK: `canOpen` is true only with a description or an image, the magnifying glass is drawn only then, and opening changes local state and loads only the image through `api.imageUrl` (EvidenceFile.vue:19-31, 86, 111-116).
- API-052 OK: the description and the item name are rendered with `{{ }}`, with no `v-html` (EvidenceFile.vue:76, 117-122).
- 0.1 OK: no configuration value is hard-coded, and colours are theme classes from style.css (`paper-edge`, `kraft-dark`, `noir`) (EvidenceFile.vue:60, 87, 108).

### frontend/src/views/GameView.spec.ts

- API-063 OK: the test data builds `ItemView` with `description: null` and `image: null` through a helper (GameView.spec.ts:55-57).

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist. The invariant suite (api/src/engine/invariants.spec.ts, simulation.spec.ts) and the quota e2e test (api/test/quota.e2e-spec.ts) are already in `dev` and this Pull Request does not change them.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
