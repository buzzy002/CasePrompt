Branch feat/e7-openrouter compared as `origin/main...HEAD`, 4 files reviewed. There are no uncommitted changes.

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

### api/src/ai/ai.module.spec.ts

- AI-001 OK: the test checks that `AI_PROVIDER=openrouter` with a key and a model gives an `OpenRouterProvider` (ai.module.spec.ts:35); refusing a missing or unknown value is left to config.spec.ts, as the comment says (ai.module.spec.ts:10).
- Section 0 OK: English, Vitest, test names cite rule IDs.

### api/src/ai/ai.module.ts

- AI-001 OK: the provider is chosen once at startup from `config.ai.provider` (`fake` or `openrouter`), and `loadConfig` already refuses a missing or unknown value or missing OpenRouter variables (ai.module.ts:33-50, config.ts:89-114).
- AI-003 OK: the extra startup error names the variables, never their values (ai.module.ts:41-43).
- 0.1 OK: the timeout comes from `config.constants.AI_TIMEOUT_MS` and is not hard-coded (ai.module.ts:48).
- SEC-004 OK: the key and model come only from `AppConfig`, which is the only reader of the environment (ai.module.ts:34).

### api/src/ai/openrouter.provider.spec.ts

- AI-003 / AI-051 OK: tests check that the key is only in the Authorization header and that no error's message, stack or JSON contains the key, the prompt, the player text or the provider text (openrouter.provider.spec.ts:115, :574).
- AI-004 OK: a test checks that a 503 leads to exactly one fetch (openrouter.provider.spec.ts:564).
- AI-040 to AI-043 OK: tests check strict `json_schema`, `require_parameters` and `data_collection: "deny"`, the per-turn enum for action and ending, the null-only action when no action is available, and the non-null ending on a final turn (openrouter.provider.spec.ts:147-223).
- AI-044 / AI-045 / 3.4 / AI-050 OK: tests cover a single fence tolerated and a double fence refused, reported usage used and never estimated, the status mapping (408, 402, 429, 5xx, other 4xx), a 200 carrying an error, the network failure, and both timeouts (headers and body) (openrouter.provider.spec.ts:227-562, :607).
- Section 0 OK: English, `vi.fn`, test names cite rule IDs. None of the rules that require tests (ENG-001 to ENG-007, DATA-005, DATA-020 to DATA-024, OPS-003) applies to this file.

### api/src/ai/openrouter.provider.ts

- AI-001 OK: `OpenRouterProvider` extends the abstract `AiProvider`, and the engine depends only on that class (openrouter.provider.ts:42).
- AI-002 OK: every failure is one of the four typed errors with the usage known so far; the provider checks only JSON and shape and leaves the turn's ids to the engine (openrouter.provider.ts:84-86, :133, :166-173).
- AI-002 WARNING: `body()` can throw a plain `Error` that is none of the four typed errors (`buildJsonSchema` with no ids and null not allowed); this is unreachable with a valid case (CASE-027) and makes no call, but the engine must map it to `INTERNAL_ERROR` (openrouter.provider.ts:54).
- AI-003 OK: the key goes only into the Authorization header and never into an error, log or response (openrouter.provider.ts:66).
- AI-004 OK: one fetch per call, with no retry loop (openrouter.provider.ts:63).
- AI-040 OK: `response_format` is `json_schema` with `strict: true`, and `provider` has `require_parameters: true` and `data_collection: 'deny'` (openrouter.provider.ts:109-120).
- AI-041 OK: the JSON Schema is built for each turn from the Zod schema through `buildJsonSchema(phase, allowedIds, nullAllowed)` (openrouter.provider.ts:98-102).
- AI-042 / AI-043 / ENG-030 OK: the answer is checked against the strict Zod schema of its phase, so a missing key, an extra key or a wrong type is unusable (openrouter.provider.ts:166-172).
- AI-044 OK: `withoutFence` removes only one fence around the whole content (optional `json` tag), and anything else that is not JSON is unusable (openrouter.provider.ts:163, :242-247).
- AI-045 OK: tokens and cost are read from OpenRouter's `usage` and never estimated (null when missing); with no answer they are null and `model` is the requested one (openrouter.provider.ts:190-221).
- 3.4 OK: the timeout covers headers and body and gives `AiTimeoutError`, as does 408; 402 gives `AiCreditError`; 429, 5xx and network failures give `AiUnavailableError`; an empty content, a refusal or a `finish_reason` other than `stop` gives `AiUnusableAnswerError` (openrouter.provider.ts:58, :84-86, :154-162, :177-187).
- 3.4 WARNING: an HTTP 200 whose body is not JSON, or that has no `choices`, is classed as `AiUnusableAnswerError`, although the model gave no answer; that counts toward ENG-042 and can block the game where `AI_UNAVAILABLE` may fit better (openrouter.provider.ts:134-136, :148-149).
- AI-050 OK: every other status gives `AiUnavailableError` and keeps `httpStatus` for the call log (openrouter.provider.ts:186).
- AI-051 OK: the error body is cancelled unread, `error.message` from a 200 is never used, and the provider writes nothing to the server log (openrouter.provider.ts:74, :139-143).
- AI-051 WARNING: `AiUnusableAnswerError` does not carry the length of the answer, so the engine step cannot log it as AI-051 describes without another change (openrouter.provider.ts:133).
- AI-052 OK: the error messages are fixed strings from ai.errors.ts and never built from provider text (openrouter.provider.ts:133, :177-187).
- PRIV-001 / SEC-008 OK: there is no logging of the prompt, the answer, provider text or the key.
- PRIV-002 OK: only the system and user messages are sent, with no user id, email or game id, and only to providers that keep no data (openrouter.provider.ts:105-108, :120).
- OPS-011 OK: `durationMs` is measured from just before the fetch, and `model` is the one OpenRouter reports, falling back to the requested one (openrouter.provider.ts:55, :210-215).
- 0.1 OK: the timeout is injected from configuration; `OPENROUTER_URL` is not a constant of 0.1 (openrouter.provider.ts:20, :58).
- DATA-008 WARNING: `costUsd` comes out of `JSON.parse` as a JS number, so a cost with more than about 15 significant digits would no longer be "exactly as OpenRouter reports it" when stored as `Decimal` (openrouter.provider.ts:218, :259-263).

```json
{"blockers": 0, "missingTests": 0, "warnings": 4, "verdict": "PASS"}
```