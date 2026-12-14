Compared `origin/main...HEAD` (branch `feat/e2-engine-core`, commit 84b93bf): 13 files reviewed.

Notes on the review:
- `git diff HEAD --stat` is empty: there are no uncommitted changes.
- I read the tests but did not run them. The passing results are the ones stated by the caller.
- ENG-002 is not reviewed in the code (OPS-037), only the presence of its invariant suite.
- ENG-053 and the numbering of ENG-055 are not implemented here: `applyInvestigation` documents them as the caller's job (apply-turn.ts:23). The single transaction of 1.3 and ENG-076 is not implemented either. No code stores a Turn yet, so there is no finding. These must be checked in the step that adds storage.
- OPS-003 and DATA-020 to DATA-024 get no MISSING TEST: this Pull Request adds no code that starts games, or writes `Condition`, `Turn`, `AiCall` or `User` rows.
- OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

### api/src/engine/answer.schemas.spec.ts

- AI-041 OK: the enum of the turn's ids, plus null when allowed, is tested for both phases (answer.schemas.spec.ts:4, :26).
- AI-042 OK: the four required keys and `additionalProperties: false` are tested (answer.schemas.spec.ts:15).
- AI-043 OK: the two required keys, and the final turn without null, are tested (answer.schemas.spec.ts:35, :40).
- ENG-026 OK: the empty available set gives `null` as the only allowed type (answer.schemas.spec.ts:20).
- Section 0 OK: everything is in English.

### api/src/engine/answer.schemas.ts

- AI-041 OK: the JSON Schema is built from the Zod schemas with `action` or `ending` replaced by an enum of the ids passed for the turn (answer.schemas.ts:29).
- AI-042 OK: a strict object with exactly `action`, `new_condition`, `removed_condition` and `narration`, all required, with the right types (answer.schemas.ts:9).
- AI-043 OK: a strict object with exactly `ending` and `narration`, and null is left out of the enum when `nullAllowed` is false (answer.schemas.ts:17, :51).
- ENG-026 OK: an empty list of ids gives `z.null()` (answer.schemas.ts:48).
- ENG-030 OK: the fixed schema refuses missing keys, unknown keys and wrong types; the JSON parsing itself belongs to the provider (AI-002).
- Section 0 OK: the conditions and the narration are trimmed before they are measured or compared, and Zod's `.min()` / `.max()` are not used (answer.schemas.ts:11).

### api/src/engine/apply-turn.spec.ts

- ENG-050 OK: adding to `done` and `items`, and not gaining an owned item again, are tested (apply-turn.spec.ts:15, :24).
- ENG-051 OK: removal then addition is tested, including the same condition removed and added (apply-turn.spec.ts:36, :47).
- ENG-052 OK: a turn without an action still uses one `actionsLeft` (apply-turn.spec.ts:58).
- ENG-054 OK: the move to `RESOLUTION` at 0 is tested (apply-turn.spec.ts:68).
- ENG-076 OK: a reply with and without an ending is tested (apply-turn.spec.ts:114, :118).
- DATA-005 OK: tests check that an action and an ending that are not in the case are refused (apply-turn.spec.ts:89, :140).
- ENG-003 OK: an action whose requirements are not met is refused (apply-turn.spec.ts:95).
- ENG-007 OK: an ending whose items are not owned is refused (apply-turn.spec.ts:131).
- ENG-074 OK: a final turn without an ending is refused (apply-turn.spec.ts:144).

### api/src/engine/apply-turn.ts

- ENG-050 OK: the action is added to `done`, its `gives` are merged by set union, and `itemsGained` holds only the ids not owned before the turn (apply-turn.ts:43).
- ENG-051 OK: `removed_condition` is filtered out first, then `new_condition` is appended (apply-turn.ts:49).
- ENG-052 OK: `actionsLeft` decreases by 1 with or without an action (apply-turn.ts:56).
- ENG-054 OK: `phase` becomes `RESOLUTION` when `actionsLeft` reaches 0 (apply-turn.ts:60).
- ENG-011 OK: this file moves to `RESOLUTION` only when the counter reaches 0 (apply-turn.ts:60).
- ENG-012 OK: `FINISHED` is set only in a resolution turn that has an ending (apply-turn.ts:94).
- ENG-013 OK: both functions throw on a `FINISHED` state, so it stays terminal (apply-turn.ts:29, :78); the HTTP 409 belongs to the route step.
- ENG-003 OK: the action is looked up in the available set recomputed from the state, not only trusted from the validation (apply-turn.ts:37).
- ENG-005 OK: each counter only decreases, and only in its own phase (apply-turn.ts:56, :81).
- ENG-006 OK: `endingId`, `finishedAt` and `phase = FINISHED` are set together (apply-turn.ts:94).
- ENG-007 OK: the ending must be in the reachable set before it is recorded (apply-turn.ts:88).
- ENG-074 OK: a null ending on the final turn throws, and the code never picks an ending itself (apply-turn.ts:83).
- ENG-076 OK: `resolutionTurnsLeft` is decremented, and the ending, phase and `finishedAt` are set when there is an ending (apply-turn.ts:81, :94).
- DATA-005 OK: actions and endings are resolved only from the game's own `CaseData`, and an unknown id throws (apply-turn.ts:40, :91).
- AI-051 OK: the error messages are fixed and contain no text from the model (apply-turn.ts:41, :92).

### api/src/engine/game-state.spec.ts

- ENG-010 OK: every field of a new game is checked, with a resolution limit that is not the default (game-state.spec.ts:18).
- ENG-024 OK: `done`, `requires` and `requires_items` are each tested (game-state.spec.ts:33, :40, :49).
- ENG-025 OK: done actions are given apart from the available ones (game-state.spec.ts:65).
- ENG-026 OK: the empty available set is tested (game-state.spec.ts:71).
- ENG-071 OK: the always-reachable ending and the unlocking by items are tested (game-state.spec.ts:80, :86).
- ENG-072 OK: the final turn is tested at 1 and 2 replies left and in the three phases (game-state.spec.ts:95).

### api/src/engine/game-state.ts

- ENG-010 OK: all the starting values match the rule, with `actionsLeft` from the case (game-state.ts:9).
- 0.1 OK: the resolution limit is a parameter, not a hard-coded value (game-state.ts:6).
- ENG-024 OK: the filter is exactly "not in `done`, `requires` ⊆ `done`, `requires_items` ⊆ `items`" (game-state.ts:28).
- ENG-025 OK: available and done actions come from two separate functions (game-state.ts:24, :37); the prompt content belongs to a later step.
- ENG-026 OK: the function returns an empty list when nothing is available (game-state.ts:28).
- ENG-071 OK: the reachable endings are exactly those whose `requiresItems` are all owned, and an empty list always passes (game-state.ts:51).
- ENG-072 OK: the turn is final in the resolution when `resolutionTurnsLeft === 1` (game-state.ts:58).

### api/src/engine/invariants.spec.ts

- ENG-001 to ENG-007 OK: each violation that `checkInvariants` can report is triggered by a broken state, so the checker itself is proven (invariants.spec.ts:28).
- ENG-004 OK: the length is tested with emoji, so code points are counted (invariants.spec.ts:46).
- DATA-005 OK: a foreign ending and a foreign item are both detected (invariants.spec.ts:58, :65).

### api/src/engine/invariants.ts

- ENG-001 OK: every id of `done` is looked up in the case, and duplicates are impossible in a `Set` (invariants.ts:30).
- ENG-003 OK: the actions are replayed in order, against what was done and given before each one (invariants.ts:35).
- ENG-004 OK: duplicates after trimming, count, and length in code points are checked against the configured limits (invariants.ts:65, :68, :73).
- ENG-005 OK: negative counters are reported; the "only ever decrease" part is checked in simulation.spec.ts:114.
- ENG-006 OK: `endingId` and `finishedAt` are each compared with `phase = FINISHED` in both directions (invariants.ts:89, :92).
- ENG-007 OK: the items of the reached ending must be owned (invariants.ts:99).
- DATA-005 OK: items and endings outside the case are reported (invariants.ts:46, :98).
- 0.1 OK: the limits are received as `EngineLimits`, not hard-coded (invariants.ts:14).

### api/src/engine/simulation.spec.ts

- ENG-001 to ENG-007 OK: the invariant suite required by 1.1 exists and runs `checkInvariants` after every simulated answer, valid or refused (simulation.spec.ts:108).
- ENG-005 OK: each valid turn must use exactly one unit of the counter of its own phase (simulation.spec.ts:114).
- ENG-030 to ENG-035, ENG-073, ENG-074 OK: the suite requires that each of these refusals happened at least once, and that every ending was reached (simulation.spec.ts:137, :147).
- ENG-040 OK: a refused answer returns the same state, and the received state is compared with a copy taken before the turn (simulation.spec.ts:82, :109).

### api/src/engine/types.ts

- DATA-002 OK: `Phase`, `Side` and `Outcome` values are in capitals and match 4.2 (types.ts:6).
- CASE-035 OK: the engine uses the ids of the case file, never database UUIDs (types.ts:3).
- 1.1 OK: `GameState` holds every field of the table of 1.1, with matching types (types.ts:61).
- ENG-061 OK: `CaseData` is documented as secret, and nothing in this Pull Request returns it to a client (types.ts:40).
- 0.1 OK: `EngineLimits` is picked from the `Constants` type of the configuration module (types.ts:78).

### api/src/engine/validate-answer.spec.ts

- ENG-030 OK: wrong shapes, missing keys, unknown keys and wrong types are refused (validate-answer.spec.ts:50).
- ENG-031 OK: ids that were not sent in the turn are refused, including another case or a leading space (validate-answer.spec.ts:72).
- ENG-026 OK: with no available action, only null is accepted (validate-answer.spec.ts:79).
- ENG-032 OK: an unknown, wrongly cased or blank removal is refused (validate-answer.spec.ts:88).
- ENG-033 OK: blank, too long, duplicate and replaced conditions are tested, with lengths in code points (validate-answer.spec.ts:97, :104, :111, :120).
- ENG-034 OK: one condition too many is refused, and a replacement is accepted (validate-answer.spec.ts:126).
- ENG-035 OK: blank and too long narrations are refused, with lengths in code points (validate-answer.spec.ts:137, :144).
- ENG-073 OK: reachable, unreachable and badly shaped answers are tested (validate-answer.spec.ts:161, :168, :174).
- ENG-074 OK: the final turn requires an ending (validate-answer.spec.ts:192).

### api/src/engine/validate-answer.ts

- ENG-030 OK: the answer must match the strict investigation schema (validate-answer.ts:37).
- ENG-031 OK: `action` is compared with the ids passed for this turn, not with the case (validate-answer.ts:43).
- ENG-032 OK: the trimmed `removed_condition` must equal a current condition, case-sensitive (validate-answer.ts:46).
- ENG-033 OK: the trimmed `new_condition` is refused when blank, too long, or equal to a condition that remains after the removal (validate-answer.ts:54).
- ENG-034 OK: the count is checked after the removal and the addition (validate-answer.ts:60).
- ENG-034 WARNING: the count is checked only when `new_condition` is set, so if `CONDITION_MAX_COUNT` is lowered while a game already holds more conditions, a turn that adds none is accepted above the new cap and ENG-004 does not hold; the spec does not say what should happen to running games in that case, as it does for `RESOLUTION_TURN_LIMIT` in ENG-005 (validate-answer.ts:60).
- ENG-035 OK: `narration` is 1 to `NARRATION_MAX` characters after trimming, in both phases (validate-answer.ts:64, :94).
- ENG-073 OK: the schema, the reachable ending ids and the narration are all checked (validate-answer.ts:83, :88, :94).
- ENG-074 OK: `ending = null` is refused on a final turn (validate-answer.ts:91).
- AI-051 OK: a refusal carries the rule ID only, never the text of the model (validate-answer.ts:21).
- Section 0 OK: lengths go through `codePointLength`, on texts already trimmed by the schema (validate-answer.ts:102).
- 0.1 OK: the limits are passed in by the caller, not hard-coded (validate-answer.ts:33).

### api/test/fixtures/engine-case.ts

- 0.1 OK: the test limits deliberately differ from the defaults, so a hard-coded limit would be caught (engine-case.ts:98).
- CASE-020, CASE-021, CASE-023 to CASE-029 OK: the fixture is a valid, winnable case, so the simulation runs on a state the loader could produce (engine-case.ts:35).
- DATA-002 OK: `side` and `outcome` values are in capitals (engine-case.ts:37, :68).

## Summary

There are no blockers, no missing tests and 1 warning.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
