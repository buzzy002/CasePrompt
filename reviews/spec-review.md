Compared branch feat/favicon against origin/main (origin/main...feat/favicon); 1 file reviewed.

### frontend/public/favicon.svg

- Section 0 OK: the file holds no player-facing text, enum value or length check, so the English, capitals and code-point rules have nothing to apply to (favicon.svg:1-7).
- 0.1 OK: the icon is static artwork and contains no configuration constant of section 0.1, such as a plan name, a price or a limit (favicon.svg:1-7).
- API-025 / API-055 OK: no plan name, limit or price is written in the icon (favicon.svg:1-7).
- API-052 / ENG-062 OK: the file is a static asset that `index.html` links with `<link rel="icon">` (frontend/index.html:5), and no Vue template or `v-html` uses it.
- PRIV-004 / PRIV-005 OK: the change touches neither the legal page nor how narration is labelled.
- DESIGN.md section 2 (theme colours) OK: every colour matches a variable in frontend/src/style.css: `#cbb384` is `--color-kraft-dark` (favicon.svg:2), `#efe8d5` is `--color-paper` (favicon.svg:3), `#dec594` is `--color-kraft` (favicon.svg:4), `#141414` is `--color-noir` (favicon.svg:5) and `#b93b2a` is `--color-stamp` (favicon.svg:6), with no new hexadecimal value and no second red.
- DESIGN.md "Do not" list OK: the icon uses no gradient, shadow, filter, blur, pure white or font, where the old Vite icon used blur filters and off-theme purples (favicon.svg:1-7).
- DESIGN.md section 9 / section 11 WARNING: DESIGN.md:177 still says the favicon is the Vite default and DESIGN.md:203 still lists replacing it as open, so the document is now out of date; CLAUDE.md allows this, the PR must say so in its description, and a separate PR updates DESIGN.md.
- OPS-038 OK: scripts/review.mjs and .github/workflows/spec-review.yml both exist, and the PR changes a file under `frontend/`, so it is not exempt and needs this recorded review.

```json
{"blockers": 0, "missingTests": 0, "warnings": 1, "verdict": "PASS"}
```
