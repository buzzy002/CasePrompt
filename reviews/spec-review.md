Compared: `feat/f2-api-client`, `origin/main...HEAD`, 4 files reviewed (all added, all in `/home/lenovo/Bureau/CasePrompt/frontend/src/api/`). There are no uncommitted changes. This is a read-only review: lint, build and tests were not run.

### frontend/src/api/client.spec.ts

- Section 0 OK: code, comments and test names are in English, and enum values are in capitals (client.spec.ts:61, client.spec.ts:230).
- Section 0.1 OK: no configuration constant is hard-coded in the tests.
- API-001 OK: tests check the `/api` prefix, the JSON body with its Content-Type, the parsed response and the 204 case (client.spec.ts:57, client.spec.ts:76, client.spec.ts:88).
- API-002 OK: tests check `Bearer <token>`, no header without a token or getter, and that the token is read again on every request (client.spec.ts:176, client.spec.ts:187, client.spec.ts:198, client.spec.ts:208).
- API-010 OK: tests check that status, `code` and `message` are read from the error body, and that `details` is kept for `VALIDATION_FAILED` (client.spec.ts:100, client.spec.ts:119).
- API-011 OK: the 20 expected texts were compared with the 5.2 and 3.4 tables and match, and `Record<ErrorCode, string>` makes the type check fail if a code is missing (client.spec.ts:230).
- API-011 OK: tests cover the fallback to `INTERNAL_ERROR` for a non-JSON error body, a body without `code`, a network failure, an invalid 2xx body and an unknown code (client.spec.ts:138, client.spec.ts:147, client.spec.ts:156, client.spec.ts:165, client.spec.ts:261).
- API-051 / AI-052 OK: a test proves that the displayed text comes from `code` and does not contain the API's `message` (client.spec.ts:269).

### frontend/src/api/client.ts

- Section 0 OK: everything is in English, and no text length is measured here.
- Section 0.1 OK: no configuration value is hard-coded.
- API-001 OK: every request goes to `'/api' + path`, and bodies and responses are JSON (client.ts:84, client.ts:93, client.ts:98, client.ts:112).
- API-002 OK: the token is sent as `Authorization: Bearer <token>`, only when one exists, so public routes work without it (client.ts:85).
- API-003 OK: a route with no body gets neither a body nor a Content-Type, which the API accepts (client.ts:91).
- API-010 OK: `code`, `message` and `details` are read from the documented error shape, which matches what `api/src/common/errors.ts` sends (client.ts:52).
- API-011 OK: the client creates no new code, and a network failure or unreadable response is reported as `INTERNAL_ERROR`, "anything else" (client.ts:68, client.ts:101, client.ts:114).
- API-051 / AI-052 OK: `ApiError.message` holds the API's developer text and is documented as never to be shown, with `messageFor(code)` as the replacement (client.ts:3); no view uses either yet.
- AI-004 OK: a failed request is thrown once and never retried automatically (client.ts:97, client.ts:104).
- API-050 not applicable yet: no turn input exists in the front end, and a failed request throws, so the future view can keep the text.

### frontend/src/api/errorMessages.ts

- Section 0 OK: messages and comments are in English.
- API-011 OK: the 20 codes of the table are all present, with no extra code, and each shown text matches the spec exactly (errorMessages.ts:9).
- API-011 OK: `SERVICE_UNAVAILABLE`, "not shown to players", has no invented text and uses the `INTERNAL_ERROR` message (errorMessages.ts:29).
- 3.4 OK: the four `AI_*` texts match the failure table exactly (errorMessages.ts:24).
- API-051 / AI-052 OK: `messageFor` takes only the `code`, so neither the API's `message` nor provider text can reach the player through it (errorMessages.ts:33).

### frontend/src/api/types.ts

- Section 0 / DATA-002 OK: `Role`, `Plan`, `Side`, `Phase`, `Outcome` and `AiFailureKind` have exactly the values of 4.2, in capitals (types.ts:4).
- 5.3 OK: `UserView`, `CaseView`, `TurnView`, `ItemView`, `EndingView`, `GameView`, `PlanView`, `CheckoutQuote`, `GameSummary` and `TurnResult` match the spec field by field, nullability included (types.ts:12 to types.ts:103).
- DATA-021 OK: `TurnView.phase` excludes `FINISHED` (types.ts:34), while `GameView`, `GameSummary` and `TurnResult.game` correctly keep all three phases.
- DATA-023 OK: `simulatedFailure` is nullable, as it must be for a user who is not an administrator (types.ts:17).
- API-006 OK: dates (`startedAt`, `finishedAt`) and money (`price`, `total`) are strings, never numbers (types.ts:64, types.ts:72, types.ts:78).
- API-010 OK: `ApiErrorBody` has `statusCode`, `code`, `message` and an optional `details` list of `{ path, message }` (types.ts:129).
- API-011 OK: `ErrorCode` lists exactly the 20 codes of the table, the same set as `ERROR_STATUS` in `api/src/common/errors.ts` (types.ts:106).
- API-025 / API-055 OK: `PlanView` carries the name, limit, price and currency from the API, and no plan value is hard-coded (types.ts:68).
- API-057 OK: `GameView.playerTextMax` is typed, so the input limit can be read from the API (types.ts:59).
- API-053 / PRIV-005 OK: `TurnView.aiGenerated` is the literal `true`, as in 5.3 (types.ts:37).
- ENG-061 OK: no secret field (`truth`, `meaning`, `ai_hint`, conditions, `unusableAnswers`, action ids) appears in any shape.

### Repository check

- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.
- Required tests: no MISSING TEST applies, because the diff adds no engine, quota or loader code covered by ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024 or OPS-003.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```