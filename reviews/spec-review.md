Branch feat/f9-checkout-ui compared with origin/main...HEAD (written as `origin/main...feat/f9-checkout-ui`), 5 files reviewed.

OPS-038: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist in the worktree.

### frontend/src/components/PlanCard.vue

- API-055 OK: the plan name shown is `plan.name` from the `PlanView` prop, never the enum value (PlanCard.vue:12).
- API-025 / 0.1 OK: the games per month, price and currency all come from the `PlanView` prop, with nothing hard-coded (PlanCard.vue:13-14).
- API-052 OK: every text is rendered with `{{ }}`, with no `v-html` (PlanCard.vue:12-14).
- Section 0 OK: the code and the UI text are in English (PlanCard.vue:13).

### frontend/src/views/CheckoutView.spec.ts

- Section 0 OK: the tests are in English and named after the rule IDs they check (API-056, API-051, API-026, OPS-006) (CheckoutView.spec.ts:85-206).
- API-025 / 0.1 OK: the fixtures use names, prices and a currency that are not the defaults, so the tests would catch hard-coded plan data (CheckoutView.spec.ts:21-37).

### frontend/src/views/CheckoutView.vue

- API-056 OK: the page shows the plan name and price, a "Discount code" field with an "Apply" button, and the total (CheckoutView.vue:95-126).
- API-056 OK: "Confirm" is enabled only when the quote's total is `"0.00"` and no request is running, and changing the code throws the quote away (CheckoutView.vue:23-31, 130).
- API-056 OK: the only field is the discount code (no card, bank or billing field), and the exact sentence "This is a school project: no payment is taken." is shown (CheckoutView.vue:103-109, 128).
- OPS-006 OK: the discount field starts empty (`ref('')`), so no code is shown on the page (CheckoutView.vue:19).
- API-026 OK: both calls send only `plan: 'PREMIUM'` (the enum value used as a request parameter, never displayed) with the code, and "Confirm" calls `POST /api/checkout`, which checks the code again (CheckoutView.vue:59, 72).
- API-051 OK: error texts come from `messageFor(errorCode)` / `ErrorCard`, chosen by `code` and never from the API's `message` (CheckoutView.vue:88-91, 116-118).
- API-055 OK: the plan name is `plan.name` from `GET /api/plans`, and no enum value appears on screen (CheckoutView.vue:95).
- API-025 / 0.1 OK: the price and currency come from `GET /api/plans` and the quote, never hard-coded (CheckoutView.vue:41-42, 96, 123-124).
- API-052 OK: everything is rendered with `{{ }}`, with no `v-html` (CheckoutView.vue:95-128).
- API-010 / API-011 OK: the only code set locally is `INTERNAL_ERROR`, which is in the list of API-011 (CheckoutView.vue:44, 90).
- Section 0 OK: the code, comments and UI text are in English (CheckoutView.vue:84, 105, 128).

### frontend/src/views/PlansView.spec.ts

- Section 0 OK: the tests are in English and named after the rule IDs they check (API-025, API-055, OPS-005, API-026, API-051) (PlansView.spec.ts:67-131).
- API-025 / 0.1 OK: the fixtures use names, limits and prices that are not the defaults, so the tests would catch hard-coded plan data (PlansView.spec.ts:16-32).

### frontend/src/views/PlansView.vue

- API-025 OK: the list of plans is read from `GET /api/plans` only, and nothing about plans is hard-coded (PlansView.vue:25-26, 44).
- API-055 OK: each plan is shown through `PlanCard` with its configured name, and the enum value is only compared in code, never displayed (PlansView.vue:44-48).
- OPS-005 OK: a non-premium player reaches the checkout page through an "Upgrade" link, and nothing is charged (PlansView.vue:48-50).
- API-051 OK: a failed load shows `ErrorCard`, whose text is chosen from the code (PlansView.vue:28, 41).
- API-052 OK: there is no `v-html`, and the texts use `{{ }}` (PlansView.vue:45-50).
- 0.1 OK: no configuration constant is hard-coded (PlansView.vue:1-54).
- Section 0 OK: the code, comments and UI text are in English (PlansView.vue:18-19, 46, 49).

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
