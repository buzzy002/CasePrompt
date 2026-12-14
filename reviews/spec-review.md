Branch feat/f1-front-skeleton compared as `origin/main...HEAD`: 34 files reviewed (`reviews/` excluded). There are no uncommitted changes.

### frontend/.gitignore

No rule applies.

### frontend/.prettierrc

No rule applies.

### frontend/.vscode/extensions.json

No rule applies.

### frontend/README.md

No rule applies.

### frontend/eslint.config.js

No rule applies.

### frontend/index.html

- Section 0 OK: the page is declared English (`lang="en"`) and titled "CasePrompt" (index.html:2, index.html:7).

### frontend/package-lock.json

No rule applies.

### frontend/package.json

No rule applies.

### frontend/public/favicon.svg

No rule applies.

### frontend/public/icons.svg

No rule applies.

### frontend/src/App.vue

- Section 0 OK: all interface text is English (App.vue:10-14).
- API-052 OK: no `v-html`; the header only holds static `RouterLink` text (App.vue:9-15).
- OPS-023 OK: the navigation has no link to `/admin`, so the dashboard is not shown to players (App.vue:12-15).
- API-025 / API-055 OK: the "Plans" link is a static label and holds no plan name, limit or price (App.vue:14).

### frontend/src/components/common/BaseButton.vue

- Section 0 OK: code and comments are English, and the content comes from a slot, so it is rendered as text (BaseButton.vue:31).

### frontend/src/components/common/BaseInput.vue

- Section 0 OK: no length is counted with `text.length` or native `minlength` / `maxlength`, and the comment says lengths are code points after trimming, with passwords untrimmed (BaseInput.vue:4-8).
- API-057 / 0.1 OK: no player text limit is hard-coded in the component (BaseInput.vue:40-52).
- API-052 OK: the label is rendered with `{{ }}`, never with `v-html` (BaseInput.vue:38).

### frontend/src/components/common/PaperCard.vue

No rule applies.

### frontend/src/main.ts

No rule applies.

### frontend/src/router/index.spec.ts

No rule applies (a structural router test; no rule in the spec requires it).

### frontend/src/router/index.ts

- PRIV-004 OK: `/legal` exists and is public, with no `requiresAuth` (index.ts:62).
- API-025 OK: `/plans` is public, so the landing and plans pages can read `GET /api/plans` without a token (index.ts:49).
- OPS-023 WARNING: `/admin` declares `requiresAdmin` but no navigation guard enforces it yet ("comes with step F4"), so a player can open the placeholder by URL until F4; the API still refuses the data with 403 (index.ts:67, index.ts:72).

### frontend/src/style.css

- Section 0 OK: comments are English, and the font is self-hosted with no call to a third party (style.css:1-6).

### frontend/src/views/AccountView.vue

No rule applies (static placeholder).

### frontend/src/views/AdminView.vue

No rule applies (static placeholder; access control is covered under router/index.ts).

### frontend/src/views/CasesView.vue

No rule applies (static placeholder).

### frontend/src/views/CheckoutView.vue

- API-056 OK on the prohibition: the page contains no card, bank or billing field (CheckoutView.vue:2).
- API-056 WARNING: the placeholder does not yet show the required text "This is a school project: no payment is taken.", which must be added before this page ships (CheckoutView.vue:2).

### frontend/src/views/GameView.vue

- API-052 / ENG-062 / API-053 / API-057 OK: the placeholder renders no narration, result, item or input yet, so nothing is rendered as HTML and no limit is hard-coded (GameView.vue:2).

### frontend/src/views/GamesView.vue

No rule applies (static placeholder).

### frontend/src/views/LandingView.vue

- API-025 / API-055 / OPS-005 OK: no plan name, limit or price is hard-coded (LandingView.vue:2).
- PRIV-004 WARNING: the landing page placeholder does not link to `/legal` yet, which PRIV-004 requires once the page is built (LandingView.vue:2).

### frontend/src/views/LegalView.vue

- PRIV-004 WARNING: `/legal` is only a heading placeholder and does not yet state who runs the site, the data stored and why, the AI narration through OpenRouter, the advice not to type personal information, retention, or how to delete the account (LegalView.vue:2).

### frontend/src/views/LoginView.vue

No rule applies (static placeholder).

### frontend/src/views/NotFoundView.vue

No rule applies (static placeholder).

### frontend/src/views/PlansView.vue

- API-025 / API-055 OK: no plan name, limit or price is hard-coded (PlansView.vue:2).

### frontend/src/views/RegisterView.vue

- PRIV-004 WARNING: the sign-up placeholder has no form yet and so no link to `/legal`, which PRIV-004 requires from the sign-up form (RegisterView.vue:2).

### frontend/tsconfig.app.json

No rule applies.

### frontend/tsconfig.json

No rule applies.

### frontend/tsconfig.node.json

No rule applies.

### frontend/vite.config.ts

- 0.1 OK: none of the tunable constants of 0.1 is hard-coded (vite.config.ts:5-15).
- 0.1 WARNING: the dev proxy target hard-codes `http://localhost:3000`, which duplicates the API's `PORT` default (a deployment setting, not a 0.1 constant), so a local `PORT` change silently breaks the dev proxy (vite.config.ts:9).

### Repository checks

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 6, "verdict": "PASS"}
```
