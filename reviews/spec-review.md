Branch feat/d1-theme-colours compared with `origin/main...HEAD`: 6 files reviewed. There are no uncommitted changes.

### CLAUDE.md

No rule applies.

### docs/DESIGN.md

No rule applies.

### frontend/src/components/common/BaseButton.vue

- Section 0 OK: the classes and comments are in English, and the component has no length counting and no enum values (BaseButton.vue:25-29).
- 0.1 OK: the change only touches colour classes and hard-codes no configuration constant from section 0.1 (BaseButton.vue:26-27).
- API-052 OK: the label comes through `<slot />`, and the component has no `v-html` (BaseButton.vue:39, BaseButton.vue:49).

### frontend/src/components/common/PaperCard.vue

- Section 0 OK: the only change is the drop-shadow class, which now reads `var(--color-clip-shadow)`, and every comment is in English (PaperCard.vue:25).
- 0.1 OK: the file holds no configuration constant (PaperCard.vue:25).
- API-052 OK: the content comes through `<slot />`, and the component has no `v-html` (PaperCard.vue:64).

### frontend/src/style.css

- 0.1 OK: the new variables (`noir-light`, `white`, `clip-shadow`, `won`, `mixed`) and the new value of `stamp-dark` are visual theme values, not configuration constants from section 0.1 (style.css:12-30).
- Section 0 OK: the comments are in English (style.css:14, style.css:28).

### frontend/src/views/GamesView.vue

- Section 0 OK: `OUTCOME_CLASSES` is keyed by the capital enum values `WIN`, `MIXED` and `LOSS`, and the screen shows only the English labels, never the enum values (GamesView.vue:33-37, GamesView.vue:112).
- 0.1 OK: the file hard-codes no configuration constant, and the outcome colours are theme classes (GamesView.vue:34-36).
- API-051 OK: error messages are still chosen from the `code` through `ErrorCard` and `errorCodeOf` (GamesView.vue:55, GamesView.vue:66, GamesView.vue:76).
- API-052 OK: the case title and the outcome label are rendered with `{{ }}`, and the file has no `v-html` (GamesView.vue:103, GamesView.vue:112).
- API-004 / API-010 / API-011 OK: the view uses the `GameSummary` shape of 5.3 and the error codes of API-011 only (GamesView.vue:6, GamesView.vue:68).
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
