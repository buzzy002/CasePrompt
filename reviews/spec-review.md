Compared: `feat/e3-prompts`, `origin/main...HEAD`, 10 files reviewed.

No uncommitted changes. This was a review by reading: no test, lint or build was run. The content rules of the templates (AI-010, AI-013, AI-022, AI-032, AI-033) are left to the trap tests (OPS-037) and are not judged here.

### api/prompts/investigation.txt

- AI-011 OK: uses all fifteen placeholders of its list and no other (investigation.txt:4-55).
- AI-020 OK: done actions are labelled as already done and not triggerable, and the three answer limits are given (investigation.txt:29, 50-55).
- AI-021 OK: no placeholder carries endings, `resolution.*`, `actionsLeft` or personal data (investigation.txt:1-59).
- AI-042 OK: the answer format names exactly the four keys, with nullable types that match the table (investigation.txt:58-59).
- 0.1 OK: `NARRATION_MAX`, `CONDITION_MAX_LENGTH` and `CONDITION_MAX_COUNT` come from placeholders, not from digits in the text (investigation.txt:50, 52, 55).
- AI-072 WARNING: the template is added without `traps.json` or `trap-results.json`, and no CI check exists yet to refuse that. The MUST binds the CI check, which this diff does not contain, so no rule is broken here. Until a trap run passes, nothing verifies the content rules that OPS-037 leaves to the trap tests; this applies to both templates (investigation.txt:1).

### api/prompts/resolution.txt

- AI-011 OK: uses all fourteen placeholders of its list and no other (resolution.txt:4-47).
- AI-030 OK: evidence is given as two numbers only, and the model is told never to say what is missing (resolution.txt:25).
- AI-031 OK: no placeholder carries actions, conditions, `scene.*` or personal data (resolution.txt:1-51).
- ENG-072 OK: the prompt states whether the turn is final and what that implies (resolution.txt:35, 40).
- AI-043 OK: the answer format names exactly the two keys, `ending` and `narration`; the final-turn exception is stated in rule 3 (resolution.txt:40, 50-51).
- 0.1 OK: `NARRATION_MAX` comes from its placeholder (resolution.txt:47).

### api/src/ai/ai.module.spec.ts

- AI-011 OK: checks that the module starts with the real templates and provides the renderer (ai.module.spec.ts:28).
- AI-001 OK: the existing provider-choice tests are kept (ai.module.spec.ts:22, 34).

### api/src/ai/ai.module.ts

- AI-011 OK: `loadTemplates()` runs in the provider factory and `AppModule` imports `AiModule`, so an invalid template stops the startup (ai.module.ts:18-19).
- 0.1 OK: the limits come from the injected `AppConfig` (ai.module.ts:18-20).
- AI-001 OK: the provider selection is unchanged by this diff (ai.module.ts:31-39).

### api/src/ai/player-text.spec.ts

- AI-012 OK: covers case, nested and rebuilt tags, harmless `<` signs, and an attempt to close the tag (player-text.spec.ts:4-21).

### api/src/ai/player-text.ts

- AI-012 OK: removes `<player` and `</player` case-insensitively until the text stops changing, then wraps it (player-text.ts:5-21).
- AI-014 OK: `wrapPlayer` cleans the text itself, so a caller cannot wrap a raw text (player-text.ts:19-21).
- ENG-021 WARNING: the cleaning follows AI-012 literally, so `<player>` becomes `>` and not an empty text, whereas ENG-021 describes a text of nothing but `<player>` tags as empty once cleaned. The 400 check belongs to the turn step and is not in this diff, but an emptiness test on this result would not catch that case, so the spec wording should be settled first (player-text.ts:10).

### api/src/ai/prompt.renderer.spec.ts

- AI-015 OK: covers the entry formats, the sort by id, file order and condition order (prompt.renderer.spec.ts:68-122, 212-246).
- AI-020, AI-030 OK: covers the `HISTORY_WINDOW` cut, the evidence counts and the unowned `helped_by` item (prompt.renderer.spec.ts:124, 185, 225, 258).
- AI-021, AI-031, ENG-025, PRIV-002 OK: checks on the real templates that unreached content, `actionsLeft`, an email and a game id are absent (prompt.renderer.spec.ts:161, 192, 277).
- AI-014 OK: checks that a past player text cannot leave its tags in either phase (prompt.renderer.spec.ts:136, 258).
- ENG-026, ENG-072 OK: covers the empty available set and the final-turn flag (prompt.renderer.spec.ts:146, 248).
- 0.1 OK: the test limits differ from the defaults, so a hard-coded limit would fail (prompt.renderer.spec.ts:15-20).
- AI-010 WARNING: the leak tests search the whole real prompt for fixture ids that are ordinary words (`doubt`, `convicted`, `acquitted`), so a harmless rewording of a template could fail a TypeScript test (prompt.renderer.spec.ts:176, 285).

### api/src/ai/prompt.renderer.ts

- ENG-024 OK: the available set comes from the engine's `availableActions`, not from a second implementation (prompt.renderer.ts:63).
- ENG-025 OK: only available and done actions and owned items are rendered, in separate placeholders (prompt.renderer.ts:61-71).
- ENG-026 OK: an empty available set is rendered as `(none)` and the prompt is still built (prompt.renderer.ts:132-134).
- ENG-071 OK: the endings come from the engine's `reachableEndings` (prompt.renderer.ts:101).
- ENG-072 OK: `is_final_turn` comes from the engine's `isFinalTurn`, true when one reply is left (prompt.renderer.ts:105).
- AI-011 OK: every placeholder has a value, enforced by the type, and an empty list or history is written `(none)` (prompt.renderer.ts:52-76, 89-108, 116-134).
- AI-012 OK: the user message is the cleaned and wrapped player text (prompt.renderer.ts:112-114).
- AI-014 OK: each past player text goes through `wrapPlayer` (prompt.renderer.ts:122).
- AI-015 OK: entry formats match the table, id-keyed lists are sorted by id, and details and conditions keep their own order (prompt.renderer.ts:59-72, 97-106, 132-172).
- AI-020 OK: the values are those listed, `meaning` appears only when present, and only owned `helped_by` names are given (prompt.renderer.ts:52-76, 153-172).
- AI-021 OK: no ending, `resolution.*`, `actionsLeft` or personal data is read for the investigation prompt (prompt.renderer.ts:52-76).
- AI-030 OK: the values are those listed, with evidence counted over owned items and over the whole case; `HistoryTurn` has no phase, so the turn step must pass resolution turns only, as the comment says (prompt.renderer.ts:79-109).
- AI-031 OK: no unreachable ending, unowned item, action, condition or `scene.*` is read for the resolution prompt (prompt.renderer.ts:89-108).
- PRIV-002 OK: values are picked field by field from the case, the state and the two history texts, so no account or game id can enter (prompt.renderer.ts:18-22, 52-108).
- AI-051 OK: the prompt is returned to the caller and never logged or put in an error (prompt.renderer.ts:37-127).
- CASE-035 OK: prompts use the case file's ids (`code`), never database UUIDs (prompt.renderer.ts:102, 168).
- 0.1 OK: the history window and the limits are read from the injected constants (prompt.renderer.ts:73-75, 107, 119).

### api/src/ai/prompt.templates.spec.ts

- AI-011 OK: covers missing, unknown, badly spaced, empty and unclosed placeholders, plus the two real templates (prompt.templates.spec.ts:33-72, 109).
- AI-014 OK: checks that a placeholder typed inside a value is not filled (prompt.templates.spec.ts:90).
- AI-015 OK: checks that values holding `$` patterns are written unchanged (prompt.templates.spec.ts:99).

### api/src/ai/prompt.templates.ts

- AI-010 OK: the templates are read from `api/prompts/investigation.txt` and `resolution.txt`, and the path resolves from both `src/ai` and `dist/ai` (prompt.templates.ts:52, 89-91).
- AI-011 OK: both placeholder lists match the spec table, and any missing, unknown or unclosed placeholder throws (prompt.templates.ts:5-39, 58-71, 93-111).
- AI-014 OK: placeholders are replaced in a single pass, so a `{{truth}}` typed by the player is never expanded (prompt.templates.ts:78-87).
- AI-051 OK: the startup error names files and placeholders only, with no case text or player text (prompt.templates.ts:68, 100-110).

Repository checks: OPS-038 OK, `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist. No MISSING TEST: the diff adds no code covered by ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024 or OPS-003.

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```