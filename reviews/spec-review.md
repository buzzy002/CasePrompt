Branch feat/f1-front-skeleton compared with `origin/main...HEAD`: 34 files reviewed. There are no uncommitted changes.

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

- Section 0 OK: the document is declared English with `lang="en"` (index.html:2).
- Style WARNING: the page title is still the Vite template's "frontend", not the product name "CasePrompt" (index.html:7).

### frontend/package-lock.json

No rule applies.

### frontend/package.json

- OPS-031 WARNING: the new `lint`, `build` and `test` scripts are not run by any CI workflow, because `origin/main` only has `.github/workflows/spec-review.yml`, so front-end failures would not block a merge (package.json:7-12).

### frontend/public/favicon.svg

No rule applies.

### frontend/public/icons.svg

No rule applies.

### frontend/src/App.vue

- API-052 / ENG-062 OK: the template uses no `v-html`, and all text is static or rendered through components (App.vue:5-20).
- API-025 / API-055 OK: the header shows only a "Plans" link, with no plan name, limit or price hard-coded (App.vue:14).
- 0.1 OK: no configuration constant is hard-coded (App.vue:1-20).
- Section 0 OK: all interface text is in English (App.vue:10-14).

### frontend/src/components/common/BaseButton.vue

- API-052 OK: the content comes in through `<slot />`, with no `v-html` (BaseButton.vue:31).
- Section 0 OK: the code is in English (BaseButton.vue:1-33).

### frontend/src/components/common/BaseInput.vue

- Section 0 OK: no native `minlength` / `maxlength` is set, and the comment requires code-point lengths after trimming (`[...value.trim()].length`), with passwords left untrimmed (BaseInput.vue:5-8).
- API-057 / 0.1 OK: the component hard-codes no length limit, so a caller can pass `GameView.playerTextMax` later (BaseInput.vue:11-18).
- API-052 OK: the label is rendered with `{{ label }}`, not `v-html` (BaseInput.vue:38).

### frontend/src/components/common/PaperCard.vue

- API-052 OK: the content comes in through `<slot />`, with no `v-html` (PaperCard.vue:20).
- Section 0 OK: the comments are in English (PaperCard.vue:15).

### frontend/src/main.ts

- 0.1 OK: the app is set up with no hard-coded configuration value (main.ts:7).

### frontend/src/router/index.spec.ts

- No rule in the spec needs a test for this file; the router test checks that `/games/:gameId` resolves to `GameView` (index.spec.ts:7-14).

### frontend/src/router/index.ts

- PRIV-004 OK: a public `/legal` route exists, with no `requiresAuth` (index.ts:62).
- OPS-023 WARNING: `/admin` is marked `requiresAdmin`, but no navigation guard exists yet (deferred to F4 by the comment), so the front end does not yet hide the admin page from players (index.ts:63-68, 72).

### frontend/src/style.css

- Section 0 OK: the comments are in English, and the font is self-hosted through Fontsource, so no third-party font request is made (style.css:1-6).
- 0.1 OK: only theme colours and fonts are defined, no configuration constant (style.css:9-21).

### frontend/src/views/AccountView.vue

- API-052 OK: this is a static placeholder with no `v-html` (AccountView.vue:2).

### frontend/src/views/AdminView.vue

- API-052 OK: this is a static placeholder with no `v-html` (AdminView.vue:2).

### frontend/src/views/CasesView.vue

- API-052 OK: this is a static placeholder with no `v-html` (CasesView.vue:2).

### frontend/src/views/CheckoutView.vue

- API-056 OK on the MUST NOT: the page has no card, bank or billing field (CheckoutView.vue:2).
- API-056 WARNING: the page is a placeholder and does not yet show the plan, price, discount field, total, or the required sentence "This is a school project: no payment is taken." It must before any deployment (CheckoutView.vue:2).

### frontend/src/views/GameView.vue

- API-052 / ENG-062 OK: this is a static placeholder with no `v-html`; API-050, API-051, API-053, API-054 and API-057 have no code to check yet (GameView.vue:2).

### frontend/src/views/GamesView.vue

- API-052 OK: this is a static placeholder with no `v-html` (GamesView.vue:2).

### frontend/src/views/LandingView.vue

- PRIV-004 WARNING: the landing page is a placeholder with no link to `/legal` yet, which PRIV-004 requires once the page is built (LandingView.vue:2).

### frontend/src/views/LegalView.vue

- PRIV-004 WARNING: the `/legal` page is a placeholder that does not yet say who runs the site, what data is stored and why, the AI/OpenRouter disclosure, the advice not to type personal information, the retention period, or how to delete the account (LegalView.vue:2).

### frontend/src/views/LoginView.vue

- API-052 OK: this is a static placeholder with no `v-html` (LoginView.vue:2).

### frontend/src/views/NotFoundView.vue

- API-052 OK: this is a static placeholder with no `v-html` (NotFoundView.vue:2).

### frontend/src/views/PlansView.vue

- API-025 / API-055 OK: the placeholder hard-codes no plan name, limit or price (PlansView.vue:2).

### frontend/src/views/RegisterView.vue

- PRIV-004 WARNING: the sign-up page is a placeholder with no link to `/legal` yet, which PRIV-004 requires once the form is built (RegisterView.vue:2).

### frontend/tsconfig.app.json

No rule applies.

### frontend/tsconfig.json

No rule applies.

### frontend/tsconfig.node.json

No rule applies.

### frontend/vite.config.ts

- API-001 OK: the dev server proxies only `/api` to the API (vite.config.ts:8-10).
- 0.1 OK: no constant from section 0.1 is hard-coded.
- WARNING: the dev proxy target `http://localhost:3000` hard-codes the API port, which is a deployment setting (`PORT`), so a local API on another `PORT` breaks the dev proxy; this breaks no rule (vite.config.ts:9).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 9, "verdict": "PASS"}
```
