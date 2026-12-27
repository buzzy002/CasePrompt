Branch feat/f11-landing-legal compared with `origin/main...HEAD`, excluding `reviews/`: 10 files reviewed.

There is one uncommitted change (`.gitignore`). It is not part of this review.

### frontend/src/components/LegalFooter.vue

- PRIV-004 OK: the footer holds a `RouterLink` to `/legal`, which lets the landing, plans and profile pages link the legal page the same way (LegalFooter.vue:9).
- API-052 OK: the slot and the link text are rendered as text, with no `v-html` (LegalFooter.vue:8-11).
- Section 0 OK: the link text is in English, and its cream colour (inherited from `main`) with a `kraft` hover is readable on the desk (LegalFooter.vue:9).

### frontend/src/components/UserMenu.spec.ts

- No rule applies.

### frontend/src/style.css

- Section 0.1 OK: the two new theme colours (`note`, `note-dark`) and the two height variants (`tall`, `roomy`) are presentation only; no configuration constant is written here (style.css:10-11, style.css:28-29).

### frontend/src/views/AccountView.spec.ts

- PRIV-004 OK: a new test checks that the profile page's footer links to `/legal` (AccountView.spec.ts:93-96).

### frontend/src/views/AccountView.vue

- PRIV-003 OK: the deletion form, its confirmation in place and the password sent untrimmed are unchanged by the side-by-side layout (AccountView.vue:101-155).
- API-051 OK: the load and delete errors are shown with `messageFor(code)`, never with the API's `message` (AccountView.vue:83, AccountView.vue:121).
- API-055 OK: the plan name comes from `GET /api/plans`, and the enum value is never shown (AccountView.vue:27-29, AccountView.vue:91).
- PRIV-004 OK: the profile page now ends with the shared `LegalFooter` (AccountView.vue:158).

### frontend/src/views/LandingView.spec.ts

- PRIV-004 OK: the tests check the links to `/register`, `/login` and `/legal` for a visitor, and to `/cases`, `/games` and `/legal` when signed in (LandingView.spec.ts:58-70).
- OPS-005, API-025, API-055 OK: the tests use plan names and prices that are not the defaults, check that both plans are shown as the API sends them along with the no-payment sentence, and check that the enum values never appear (LandingView.spec.ts:72-85).
- API-051 OK: a test checks that a failed plans load shows the code's message, never the developer text, and that the rest of the page stays (LandingView.spec.ts:87-99).
- API-041 OK: a test checks that the photo's URL is under `/api/images/`, that its alt text is not empty, and that the photo is removed on an image error (LandingView.spec.ts:101-111).

### frontend/src/views/LandingView.vue

- OPS-005 OK: both plans are shown with their limits and prices from `GET /api/plans` through `PlanCard`, and the page says "This is a school project: no payment is taken." (LandingView.vue:49-50, LandingView.vue:159-161, LandingView.vue:165).
- API-025 OK: the plan names, limits and prices are read from `api.plans()`; nothing about plans is hard-coded, and `'FREE'` is only used to find the plan of a new account (LandingView.vue:25-27).
- API-055 OK: "Every new account starts with …" uses the configured name, and the enum values never reach the screen (LandingView.vue:25-27, LandingView.vue:147-149).
- API-051 OK: a failed plans load is shown with `ErrorCard`, whose text is chosen from the code (LandingView.vue:157).
- API-052 OK: every text is rendered with `{{ }}`, and there is no `v-html` in the file (LandingView.vue:58-173).
- API-041 OK: the photo comes from the public route `/api/images/bernaise-office.jpg`, a name the loaded case uses as `sceneImage` (cases/professor-bernaise.json:13), and it is removed if the file cannot be loaded (LandingView.vue:21, LandingView.vue:103-106).
- ENG-063 OK: the visitor sees only the scene image and the case title; `scene.description` and `scene.details` are never shown, and the alt text is a hand-written description of what the picture visibly shows (LandingView.vue:104, LandingView.vue:111).
- PRIV-004 OK: the landing page links the legal page through `LegalFooter` (LandingView.vue:164-166).
- Section 0.1 OK: no configuration constant is hard-coded in the page (LandingView.vue:1-57).
- Section 0 OK: every text on the page is in English (LandingView.vue:29-46, LandingView.vue:74-111).
- CASE-037 WARNING: the photo's file name and the caption "Who killed Professor Bernaise?" are copies of case content written in the code (LandingView.vue:21, LandingView.vue:111), and the comment saying the photo is left out once the case is retired is wrong: a retired case keeps its `Case` row, and the image route does not check `active` (api/src/images/images.controller.ts:51-53), so the landing page would keep showing a retired case and would not follow a change of its title.
- DESIGN.md section 3 WARNING: the `h1` is `text-3xl`, then `text-4xl` in a roomy window, which is larger than the title sizes DESIGN.md allows, and DESIGN.md does not describe the sticky notes, their tilt, the folded corner or the window-filling first screen (LandingView.vue:78, LandingView.vue:117-136); the PR says this, and DESIGN.md will be updated in a separate PR, as CLAUDE.md asks.
- DESIGN.md section 8 WARNING: the "How it works" section has a fixed maximum height from `lg` up (`lg:max-h-84`, `roomy:max-h-96`) and nothing to handle overflow, so with text-only zoom or a longer step text the notes can spill over the "Plans" section (LandingView.vue:118).

### frontend/src/views/LegalView.vue

- PRIV-004 OK: the page says who runs the site, the CasePrompt team in a school project (LegalView.vue:13-16).
- PRIV-004 OK: it lists what is stored and why (email, password hash, plan, games and typed texts, call log), and this matches what `api/prisma/schema.prisma` stores: `User` email, `passwordHash` and `plan`, `Turn.playerText`, and `AiCall` (LegalView.vue:21-37).
- PRIV-004 OK: it says the narration is written by an AI through OpenRouter (LegalView.vue:43-44).
- PRIV-004 OK: it tells players not to type personal information into the game (LegalView.vue:47).
- PRIV-004 OK: it says data is kept until the account is deleted, and that the call log then keeps only anonymous figures, which matches `AiCall.userId` and `gameId` being set to null on delete (DATA-006) (LegalView.vue:52-55).
- PRIV-004 OK: it explains how to delete the account, through a link to `/account` and the password (LegalView.vue:60-67).
- PRIV-001 OK: "We ask for nothing else when you sign up" is true; sign-up only takes `{ email, password }` (LegalView.vue:37).
- PRIV-002 OK: "Your email is not [sent]" and "Prompts only go to providers that do not keep them" are true: the OpenRouter request holds only the system and user messages, with no user field, and sets `provider.data_collection: "deny"` (api/src/ai/openrouter.provider.ts:104-122; LegalView.vue:44-45).
- API-052 OK: every text is rendered as plain template text, with no `v-html` (LegalView.vue:6-71).

### frontend/src/views/PlansView.spec.ts

- OPS-005 OK: the test now checks that the links are `/checkout` then `/legal`, that the first one is "Upgrade", and that the footer says no payment is taken (PlansView.spec.ts:86-90).

### frontend/src/views/PlansView.vue

- API-025 OK: the plans are still read only from `api.plans()`, with nothing hard-coded (PlansView.vue:26-27, PlansView.vue:45).
- OPS-005 OK: the page now says "This is a school project: no payment is taken." (PlansView.vue:56).
- PRIV-004 OK: the plans page also links the legal page through `LegalFooter` (PlansView.vue:55-57).
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 3, "verdict": "PASS"}
```
