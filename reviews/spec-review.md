Branch feat/n4-header (commit 0136d8328adc003b9d09ac6413f1eb0d03e36950) compared as `origin/dev...HEAD`, 3 files reviewed.

### frontend/src/App.spec.ts

- Section 0 OK: test names, comments and strings are in English, and the tests cite their step (`N4:`) and rule (`OPS-023:`) (App.spec.ts:73-92).
- 0.1 OK: the tests use no configuration constant and hard-code none (App.spec.ts:20-93).
- ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024, OPS-003 OK: none of them applies to a test of the front-end header, so no test is missing here.

### frontend/src/App.vue

- Section 0 OK: every text the player sees (`CasePrompt_`, `Cases`, `Plans`, `Admin`, `Login`, `Sign up`) and every comment is in English (App.vue:33-48).
- 0.1 OK: the new `_` span and the comment read no configuration value and hard-code none (App.vue:33-35).
- API-052 / ENG-062 OK: the logo cursor is a static `<span>` with no `v-html`, and no player-facing text is rendered as HTML (App.vue:33).
- API-025 / API-055 OK: the header shows no plan name, limit or price, only a link to `/plans` (App.vue:40).
- OPS-023 OK: the Admin link stays behind `auth.isAdmin`, and the new underline does not change who sees it (App.vue:42).
- PRIV-004, PRIV-005, API-050, API-051, API-053, API-054, API-056, API-057, ENG-063 OK: the change adds no narration, error display, input field, checkout or scene content, so these rules are not touched (App.vue:24-63).

### frontend/src/style.css

- 0.1 OK: the new rules hold only animation and text-decoration values, and no configuration constant (style.css:71-100).
- Section 0 OK: the comments are in English (style.css:71-97).
- API-052 OK: the rules are CSS only and render no content (style.css:71-100).
- 5.7 (API-050 to API-057) OK: the underline on `a[aria-current='page']` and the blinking `.logo-cursor` do not touch any front-end obligation of 5.7, and the colours come from the theme variables `--color-kraft` and `--color-noir` (style.css:92, style.css:99).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
