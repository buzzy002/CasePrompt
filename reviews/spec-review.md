Branch feat/a4-plans-checkout compared as `origin/main...HEAD` (reviews/ excluded); 11 files reviewed.

### api/src/app.module.ts

- API-001 OK: PlansModule is registered under the app's global `/api` prefix, so its routes are `/api/plans`, `/api/checkout/discount` and `/api/checkout` (app.module.ts:30).
- API-010 / API-011 OK: the new module gets the existing global AllExceptionsFilter and ValidationPipe, so its errors use the API-010 shape (app.module.ts:34-36).

### api/src/common/money.spec.ts

- API-006 OK: tests cover prices with exactly 2 decimals, half-up rounding without floating point, and refusal of non-decimal input; they are named after the rule ID (money.spec.ts:4-23).

### api/src/common/money.ts

- API-006 OK: `toPrice` turns the configured decimal string into a string with exactly 2 decimals, using BigInt arithmetic so no precision is lost (money.ts:7-21).
- Section 0.1 OK: no configuration value is hard-coded here; `ZERO_PRICE` is the "always `0.00`" price of `FREE` that section 0.1 fixes in the spec itself, not a tunable constant (money.ts:24).
- API-006 WARNING: section 0.1 accepts a `PLAN_PREMIUM_PRICE` with more than 2 decimals, and rounding can then display a positive price as `"0.00"` (for example `0.004`), which no rule forbids but could mislead (money.ts:13-17).

### api/src/plans/checkout.schemas.ts

- API-026 OK: `plan` is `z.literal('PREMIUM')`, so `FREE` gives 400 `VALIDATION_FAILED`; `discountCode` is a required string of at most 50 characters, and an empty one passes the schema so it can get `INVALID_DISCOUNT_CODE` later (checkout.schemas.ts:11-14).
- Section 0 OK: the 50-character limit is counted in code points after trimming through `text({ max: 50 })`, not with Zod's `.max()` (checkout.schemas.ts:13).
- API-003 OK: the body schema is a `z.strictObject`, so unknown fields are rejected with 400 `VALIDATION_FAILED` (checkout.schemas.ts:11).

### api/src/plans/checkout.service.ts

- API-026 OK: both routes check `ALREADY_ON_PLAN` first, then the code (`INVALID_DISCOUNT_CODE` when empty or unknown); `quote` changes nothing, and `checkout` checks again before changing the plan (checkout.service.ts:29-47, 53-55).
- OPS-006 OK: the plan change is one conditional update from `FREE` to `PREMIUM`; when the update loses a race, the request gets `ALREADY_ON_PLAN` (checkout.service.ts:55-68).
- OPS-007 OK: `PREMIUM` is set with no expiry and no renewal logic (checkout.service.ts:53-58).
- API-002 OK: a user deleted during the checkout gets 401 `UNAUTHENTICATED` (checkout.service.ts:61-67).
- API-011 OK: only the codes `ALREADY_ON_PLAN` (409), `INVALID_DISCOUNT_CODE` (400) and `UNAUTHENTICATED` (401) are thrown, all from API-011, with English messages (checkout.service.ts:13, 36-39, 63-66).
- OPS-005 OK: there is no payment provider and no payment field (checkout.service.ts:16).
- Section 0.1 OK: discount codes are read only from `config.constants.DISCOUNT_CODES` (checkout.service.ts:34).

### api/src/plans/plans.controller.ts

- API-025 / 5.4 OK: `GET /api/plans` is `@Public()`, has no rate limit and returns `PlanView[]` built from the config module (plans.controller.ts:22-26).
- API-026 / 5.4 OK: both checkout routes require sign-in (`@Can.Anyone()`), take `{ plan, discountCode }` and return 200 `CheckoutQuote` and 200 `UserView` (plans.controller.ts:33-57).
- SEC-007 OK: every route declares `@Public()` or `@Can.Anyone()` (plans.controller.ts:22, 33, 48).
- API-012 OK: `/discount` and `/checkout` share the `checkout` group (5 per 15 minutes) and are counted per user; the route guard counts requests that validation or the handler later rejects (plans.controller.ts:34, 49).
- API-007 OK: the global authentication and authorization guards run first, then the route's rate-limit guard, then the schema pipe, then the service checks (plans.controller.ts:33-41).
- API-004 OK: the `UserView` is built explicitly with `toUserView`; no Prisma object is returned (plans.controller.ts:56).
- API-012 WARNING: a checkout request without a valid token is refused with 401 by the global guard before the throttler runs, so it is not counted per IP even though API-012 says every request counts; this is the existing guard order of `rate-limit.ts` in main, and API-007 puts 401 before 429 (plans.controller.ts:33-35).

### api/src/plans/plans.module.ts

- No rule applies.

### api/src/plans/plans.spec.ts

- API-025 / API-055 / OPS-006 OK: unit tests cover the two PlanView with the defaults and with overridden constants, the 100 % quote, and code comparison after trimming, ignoring case, plus empty or unknown codes and an empty `DISCOUNT_CODES`; they are named after the rule IDs (plans.spec.ts:7-86).

### api/src/plans/plans.ts

- PlanView (5.3) OK: `{ plan, name, gamesPerMonth, price, currency }`, explicitly mapped, `FREE` then `PREMIUM`; names, quotas, price and currency come from section 0.1 (plans.ts:40-57).
- CheckoutQuote (5.3) OK: `{ plan, price, discountPercent, total, currency }`, with `discountPercent` 100 and `total` `"0.00"`, and money as strings (plans.ts:67-77).
- OPS-006 OK: a code is valid when, trimmed and ignoring case, it equals one of the configured codes; the config module already splits them on commas, trims them and drops empty entries; an empty code is never valid (plans.ts:84-91).
- Section 0.1 OK: `DISCOUNT_PERCENT = 100` is the spec's fixed value from OPS-006, not a tunable constant (plans.ts:64).
- API-004 OK: plain objects mapped by hand; no Prisma object (plans.ts:40-77).
- DATA-002 OK: enum values `FREE` / `PREMIUM` are in capitals (plans.ts:43, 50, 71).

### api/src/users/users.repository.ts

- OPS-006 / API-026 OK: `upgradeFromFree` is one conditional `updateMany` on `plan: 'FREE'`, so two simultaneous checkouts cannot both succeed (users.repository.ts:74-81).
- API-004 OK: it returns the `AuthUser` selected with `USER_FIELDS`, never `passwordHash` (users.repository.ts:80).

### api/test/plans.e2e-spec.ts

- API-025 / API-055 OK: e2e test of public `GET /api/plans` with overridden config values (plans.e2e-spec.ts:142-160).
- API-026 / OPS-006 OK: e2e tests cover the quote changing nothing, codes compared after trimming and ignoring case, empty or unknown codes giving `INVALID_DISCOUNT_CODE`, `ALREADY_ON_PLAN` checked before the code on both routes, and checkout returning `UserView` (plans.e2e-spec.ts:164-270).
- OPS-007 / OPS-004 OK: `PREMIUM` persists, and the premium quota applies at once after checkout (plans.e2e-spec.ts:243-248, 272-296).
- OPS-006 OK: e2e test of two parallel checkouts against the real database checks for exactly one 200 and one 409 (plans.e2e-spec.ts:298-308).
- API-003 / API-026 / section 0 OK: e2e tests cover `plan` `FREE`, missing or extra fields, a code over 50 characters, and code-point counting (plans.e2e-spec.ts:321-350).
- API-012 OK: e2e test shows the shared checkout counter, rejected requests counting, 429 `TOO_MANY_REQUESTS`, and no limit on `/api/plans` (plans.e2e-spec.ts:368-391).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
