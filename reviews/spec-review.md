Branch feat/e1-ai-module compared as `origin/main...HEAD`, 8 files reviewed (`reviews/` left out).

No rule applies.

### frontend/public/favicon.svg

- SEC-004 OK: the file lists every variable the API reads today (`PORT`, `DATABASE_URL`, `AI_PROVIDER`), and the new one has a comment (.env.example:14-16).
- SEC-004 OK: `AI_PROVIDER=fake` is a local default marked "dev only", and no production value appears (.env.example:15-16).
- AI-001 OK: the comment says the variable is required and names the two accepted values (.env.example:14).
- 0.1 OK: `AI_PROVIDER` is a deployment setting, not a tunable constant, and no 0.1 value is added (.env.example:16).

### api/src/ai/ai.errors.ts

- AI-002 OK: exactly four concrete errors exist, and each must be built with the usage known so far (ai.errors.ts:9-48).
- AI-050 OK: the optional `httpStatus` lets the provider's status reach the call log (ai.errors.ts:14-15).
- AI-003 OK: messages are fixed and the concrete constructors accept no text, so the API key cannot enter an error message (ai.errors.ts:23-48).
- AI-051 OK: for the same reason, no provider body, prompt or model answer can be carried by these errors (ai.errors.ts:23-48).
- AI-051 WARNING: `AiUnusableAnswerError` does not carry the answer's length and `AiRequest` has no game id, so when the provider rejects an answer, neither side can write the log line AI-051 describes (game id, kind, status, length) without extending this contract; no logging code exists yet, so no rule is broken today (ai.errors.ts:44-48).
- API-010 / API-011: not applicable yet, no route or filter maps these errors to HTTP.

### api/src/ai/ai.module.spec.ts

- AI-001 OK: the tests check that `fake` gives a `FakeProvider`, and that a missing, blank, wrongly cased or unknown value refuses to start (ai.module.spec.ts:14-31).
- AI-001 OK: `openrouter` is tested as a refusal to start while its provider does not exist (ai.module.spec.ts:33-37).

### api/src/ai/ai.module.ts

- AI-001 OK (fake part): the provider is chosen once by an eager factory, and a missing or unknown `AI_PROVIDER` throws at startup with no fallback to fake (ai.module.ts:5-32).
- AI-001 OK (openrouter part, not complete): `OpenRouterProvider` does not exist yet, and choosing `openrouter` always stops the server, so a missing key or model can never go unnoticed; the checks on `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` remain due with E7 (ai.module.ts:24-26).
- AI-001 OK: only the abstract `AiProvider` token is exported, so the engine can depend on it alone (ai.module.ts:8, 12).
- SEC-004 OK: the value comes from the environment, and the API refuses to start without it (ai.module.ts:27-37).
- 0.1 OK: `AI_PROVIDER` is not one of the tunable constants of 0.1, so reading it here breaks no rule; the TODO moves it to the config module in A1 (ai.module.ts:34-38).
- AI-003 OK: the startup messages name the variable but never print its value (ai.module.ts:26-30).

### api/src/ai/ai.provider.ts

- AI-001 OK: `AiProvider` is an abstract class usable as an injection token (ai.provider.ts:39-46).
- AI-002 OK: the result holds the parsed answer and a usage with `model`, `tokensIn`, `tokensOut`, `costUsd` and `durationMs` (ai.provider.ts:19-33).
- AI-004 OK: the contract states one attempt and no retry (ai.provider.ts:40-45).
- AI-041 OK: the request carries the ids allowed this turn and whether null is allowed, which is what a per-turn schema needs (ai.provider.ts:10-13).
- AI-045 OK: token counts and cost are nullable, and documented as reported by the provider, never estimated (ai.provider.ts:20-25).
- AI-021 / AI-031 / PRIV-002 OK: the request has no field for an email, user id or game id (ai.provider.ts:4-16).
- DATA-002 OK: the phase values are in capitals (ai.provider.ts:2).
- DATA-021: not applicable yet, no code writes `Turn` or `AiCall` rows; `AiPhase` already excludes `FINISHED` (ai.provider.ts:2).

### api/src/ai/fake.provider.spec.ts

- AI-060 OK: the test checks that two identical calls give equal results and that `fetch` is never called (fake.provider.spec.ts:107-116).
- AI-061 OK: both default answers, the final-turn choice, code-point ordering and the `fake` / 0 / 0 / 0 usage are tested with the literal texts of the spec (fake.provider.spec.ts:49-105).
- AI-062 OK: queue order, the return to the defaults, unusual JSON answers and the four failures are tested (fake.provider.spec.ts:118-156).
- AI-002 OK: each of the four errors is checked for its type, name, usage and provider status (fake.provider.spec.ts:159-177).

### api/src/ai/fake.provider.ts

- AI-060 OK: the provider makes no network call and uses no clock or random value (fake.provider.ts:39-48).
- AI-061 OK: the default answers have the keys of AI-042 and AI-043, and both narrations match the spec word for word (fake.provider.ts:13-15, 51-64).
- AI-061 OK: on a final turn it picks the first id of a sorted copy; the default sort equals code-point order because ids are ASCII (CASE-011), and CASE-027 guarantees at least one reachable ending (fake.provider.ts:61, 67-69).
- AI-061 OK: usage is `model: "fake"`, zero tokens and cost 0 (fake.provider.ts:18-24).
- AI-062 OK: queued answers and failures are consumed in order before the defaults, and a queued `null` is not mistaken for an empty queue (fake.provider.ts:35-47).
- AI-002 WARNING: a queued answer that does not match the response schema (such as `{}`) is returned as a success, while AI-002 says the provider itself throws `AiUnusableAnswerError` for a schema mismatch; AI-062 ("any JSON, valid or not") and ENG-030 also allow the reading where the engine checks the schema, so no clear break, but the engine must then re-check ENG-030 or a malformed answer would crash it instead of counting as unusable (fake.provider.ts:30-47).
- AI-004 OK: each call consumes one result, with no retry (fake.provider.ts:39-47).
- OPS-011 OK: `durationMs` is a constant 0 because no request is sent to a provider, which keeps the result deterministic (fake.provider.ts:17-24).
- AI-063: not applicable yet, the administrator's simulated failure belongs to a later step.

No rule applies (a structural router test; no rule in the spec requires it).

- AI-001 OK: importing `AiModule` in the root module makes the `AI_PROVIDER` check run at every startup (app.module.ts:8).
- DATA-005, DATA-020 to DATA-024, ENG-001 to ENG-007, OPS-003: not applicable yet, no engine, loader or game-creation code exists in the Pull Request or in `main`, so no test is due.
- OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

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
