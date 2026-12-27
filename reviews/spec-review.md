Branch feat/f11-landing-legal compared with `origin/main...HEAD`, 11 files reviewed (reviews/ left out).

There is one uncommitted change in `.gitignore`. It is not part of this review.

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist on HEAD.

### frontend/src/App.spec.ts

- Section 0 OK: the comment and the mocks are in English, and the mock uses `vi.fn()` as the project's Vitest convention asks (App.spec.ts:11-18).
- API-041 OK: the mocked `imageUrl` returns `/api/images/<fileName>`, the same as the real helper in endpoints.ts:133, so the landing page reached by "Logout" mounts as it does in production (App.spec.ts:16).
- API-025 OK: `api.plans` is mocked and resolves to `[]`, so the landing page reads the plans only through the API mock and no plan data is written in the test (App.spec.ts:45).

### frontend/src/components/LegalFooter.vue

- PRIV-004 OK: the footer always renders a `RouterLink` to the public `/legal` route (router/index.ts:63), so every page that uses it links to the legal page (LegalFooter.vue:9-11).
- API-052 OK: the slot and the link text are plain template content, with no `v-html` (LegalFooter.vue:7-12).
- Section 0 / 0.1 OK: the link text is in English, and no configuration value or colour is hard-coded; `hover:text-kraft` is a theme variable (LegalFooter.vue:9).

### frontend/src/components/UserMenu.spec.ts

- Section 0 OK: the comment is in English, and the mocks use `vi.fn()` with the same `imageUrl` shape as endpoints.ts:133 (UserMenu.spec.ts:11-18).
- API-025 OK: `api.plans` resolves to `[]` before each test, so the landing page shown after "Logout" hard-codes nothing about plans (UserMenu.spec.ts:48).

### frontend/src/style.css

- 0.1 OK: the new `--color-note` and `--color-note-dark` are theme variables in `@theme static`, so components use them by class and never write a hexadecimal value (style.css:28-29).
- Section 0 OK: the new comments are in English (style.css:8-9, 27).
- WARNING (DESIGN.md sections 2 and 4): the sticky-note colours (`note`, `note-dark`) and the height variants `tall` and `roomy` are not covered by DESIGN.md's colour table and contrast table (noir on `#ecd27a` is about 13:1, so it is readable, but it is not documented); the PR says a separate DESIGN.md PR will describe them (style.css:10-11, 28-29).

### frontend/src/views/AccountView.spec.ts

- PRIV-004 OK: the test checks that the profile page's footer links to `/legal` (AccountView.spec.ts:93-96).

### frontend/src/views/AccountView.vue

- PRIV-003 OK: the deletion form still sends the password as typed and only after the confirmation in place; this PR only moves it into a two-column grid (AccountView.vue:44-68, 100-155).
- API-055 OK: the plan name still comes from `GET /api/plans` through `planName`, and the enum value is never shown (AccountView.vue:27-29, 92-95).
- API-051 OK: both error paragraphs show `messageFor(code)` and never the API's `message` (AccountView.vue:83-85, 118-124).
- API-052 OK: the email and the plan name are rendered with `{{ }}`, with no `v-html` (AccountView.vue:89, 94).
- PRIV-004 OK: the new `LegalFooter` adds a link to the legal page from the profile page (AccountView.vue:157).
- 0.1 OK: no hard-coded colour or configuration value was added.
- WARNING (DESIGN.md section 4): both `PaperCard`s are `compact` and then get `max-md:p-8 md:p-6` added, a padding that is neither the standard `p-8 sm:p-10` nor the `compact` `p-5` that DESIGN.md defines (AccountView.vue:79, 100).

### frontend/src/views/LandingView.spec.ts

- PRIV-004 OK: the tests check that a visitor and a signed-in player both get a link to `/legal`, next to sign-up and login or to cases and games (LandingView.spec.ts:57-71).
- OPS-005 / API-025 / API-055 OK: the tests mock plans with names, limits, prices and a currency that are not the defaults, check they are shown as sent, check the "no payment" sentence, and check that `FREE` and `PREMIUM` never appear (LandingView.spec.ts:21-36, 73-85).
- API-051 OK: the test checks that a failed plans request shows `messageFor('INTERNAL_ERROR')` and not the developer `message` (LandingView.spec.ts:87-99).
- API-041 OK: the test checks that the photo's `src` is under `/api/images/`, that its `alt` is not empty, and that the figure goes away on `error` (LandingView.spec.ts:101-111).
- Section 0 OK: the tests are named after rule IDs, in English, and use `vi.fn()` (LandingView.spec.ts:13-18).

### frontend/src/views/LandingView.vue

- OPS-005 / API-025 OK: the plans come only from `api.plans()` and are shown through `PlanCard` with the name, games per month, price and currency sent by the API; nothing about plans is hard-coded (LandingView.vue:48-56, 165-167).
- API-055 OK: the name of the first plan is found through the `FREE` enum value but only `plan.name` is shown, so the enum never reaches the screen (LandingView.vue:26-28, 156-158).
- API-051 OK: a failed plans request sets `errorCodeOf(error)` and shows it through `ErrorCard`, which picks the text from `code` (LandingView.vue:52, 163).
- API-052 OK: every text, the steps included, is rendered with `{{ }}`, with no `v-html` (LandingView.vue:76, 139, 142, 146, 157).
- API-041 OK: the image is loaded through `api.imageUrl()`, so it comes from the public `GET /api/images/:fileName`; `bernaise-office.jpg` matches the image pattern of 2.3 and is the `scene.image` of the loaded case (cases/professor-bernaise.json:13), and the figure is removed on `@error` (LandingView.vue:22, 99-108).
- ENG-063 OK: the landing page shows the scene only through its image and the case title as caption; `scene.description` and `scene.details` are not used, and the hand-written `alt` only describes what the image shows (LandingView.vue:103-113).
- PRIV-004 OK: the page links to `/legal` through `LegalFooter`, for visitors and for signed-in players (LandingView.vue:170-172).
- Section 0 / 0.1 OK: all texts are in English, no length is counted, and the only colours are theme classes (`bg-note`, `bg-note-dark`, `text-noir`, `text-stamp` on paper) (LandingView.vue:75, 130).
- WARNING (risk, no rule broken): the case image file name and the case title are copied by hand from cases/professor-bernaise.json; a renamed or retired case leaves the caption out of date, because `onerror` only hides the photo when the file is gone (LandingView.vue:22, 112).
- WARNING (DESIGN.md section 3): the `h1` is `text-3xl`, then `roomy:text-4xl`, while DESIGN.md gives `text-2xl` on the desk and `text-xl` on paper; the PR says the large title will be described in a separate DESIGN.md PR (LandingView.vue:78-82).

### frontend/src/views/LegalView.vue

- PRIV-004 OK: the page covers each required point in plain English: who runs the site (the team, in a school project) (LegalView.vue:11-17); what is stored and why (LegalView.vue:18-38); that the narration is written by an AI through OpenRouter (LegalView.vue:40-46); not to type personal information (LegalView.vue:47); how long data is kept, until the account is deleted (LegalView.vue:50-56); and how to delete the account, from Profile with the password (LegalView.vue:58-67). The route is public (router/index.ts:63).
- PRIV-001 OK: the list (email, password hash, plan, games with the typed texts, AI call log) matches what `User`, `Game`, `Turn` and `AiCall` in api/prisma/schema.prisma store, and nothing else is asked at sign-up (RegisterView.vue only has email and password) (LegalView.vue:21-37).
- PRIV-002 / AI-040 OK: "the texts you type are sent… Your email is not… Prompts only go to providers that do not keep them" matches openrouter.provider.ts:104-121, which sends only the system and user messages, with `provider.data_collection: "deny"` (LegalView.vue:42-46).
- PRIV-003 / DATA-006 OK: "the log of AI calls then keeps only anonymous figures" matches the `AiCall` `userId` and `gameId` with `onDelete: SetNull`, and "account, games and texts are deleted at once" matches the `Game` cascade (LegalView.vue:52-55, 64-66).
- SEC-005 OK: "The password itself is not stored" matches `User.passwordHash` (LegalView.vue:23-26).
- API-052 OK: only static text, with no `v-html`.

### frontend/src/views/PlansView.spec.ts

- PRIV-004 / OPS-005 OK: the test now checks the `/checkout` and `/legal` links and the "no payment is taken" sentence in the footer (PlansView.spec.ts:86-90).

### frontend/src/views/PlansView.vue

- PRIV-004 OK: the new `LegalFooter` links the plans page to `/legal` (PlansView.vue:55-57).
- OPS-005 OK: the page says that no payment is taken, and plans still come only from `GET /api/plans` (API-025) (PlansView.vue:26, 56).
- API-052 / 0.1 OK: the footer sentence is static text, with no `v-html` and no hard-coded configuration value (PlansView.vue:56).

```json
{"blockers": 0, "missingTests": 0, "warnings": 4, "verdict": "PASS"}
```
