Branch feat/e7-openrouter compared as `origin/main...HEAD`; 4 files reviewed (reviews/ excluded; no uncommitted changes).

Note: the shell starts in `frontend/`, so the agent file's `-- . ':(exclude)reviews/'` pathspec only covered `frontend/` and listed no files. I used `':(top)' ':(top,exclude)reviews/'` instead.

### api/src/ai/ai.module.spec.ts

- AI-001 OK: a test checks that `AI_PROVIDER=openrouter` with a key and a model provides an `OpenRouterProvider` (ai.module.spec.ts:35).
- Section 0 OK: English, Vitest, tests named after rule IDs (ai.module.spec.ts:23-43).

### api/src/ai/ai.module.ts

- AI-001 OK: `createAiProvider` picks `FakeProvider` or `OpenRouterProvider` once at startup and throws if the key or model is missing, on top of `loadConfig` (ai.module.ts:33-50).
- AI-003 OK: the startup error names the missing variables and never their values (ai.module.ts:40-43).
- Section 0.1 OK: the timeout comes from `config.constants.AI_TIMEOUT_MS`, not a literal (ai.module.ts:48).
- SEC-004 OK: `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` are read only from the config module, and `api/.env.example` already lists both (ai.module.ts:34).

### api/src/ai/openrouter.provider.spec.ts

- AI-003 OK: tests check that the key is sent only in the Authorization header, and that no error's message, stack or JSON contains the key, the prompt, the player text or the provider text (openrouter.provider.spec.ts:115, 574).
- AI-040 / AI-041 / AI-042 / AI-043 OK: tests check strict `json_schema`, the `provider` options, the enum of the turn's ids plus null, null as the only value when no action is available, and no null on a final turn (openrouter.provider.spec.ts:147-223).
- AI-044 / ENG-030 / 3.4 OK: tests cover one tolerated fence, two fences, text around the JSON, bad shapes, empty, blank or null content, refusals, `finish_reason` other than `stop` and an HTTP 200 body that is not JSON (openrouter.provider.spec.ts:267, 300-426, 607-616).
- AI-045 OK: tests check that the reported usage is kept, that nothing missing is estimated, and that the requested model and null usage are used when there is no answer (openrouter.provider.spec.ts:227-265, 101-107).
- AI-050 / AI-004 / 3.4 OK: tests map 408, 402, 429, 5xx, other 4xx, HTTP 200 errors, network failures and timeouts (also during the body), check `httpStatus`, and check that only one attempt is made (openrouter.provider.spec.ts:430-572).
- Section 0 OK: English, `vi.fn`, tests named after rule IDs; the `TIMEOUT_MS` literal is test input passed to the constructor, not configuration read by the code (openrouter.provider.spec.ts:18).

### api/src/ai/openrouter.provider.ts

- AI-001 OK: `OpenRouterProvider` extends the abstract `AiProvider`, and the engine never sees OpenRouter directly (openrouter.provider.ts:42).
- AI-002 OK: every path that reaches the network ends in a parsed answer with usage or one of the four typed errors, each carrying the usage known so far (openrouter.provider.ts:75, 83-86, 133, 177-187).
- AI-002 WARNING: an impossible request (final resolution turn with no reachable id) makes `buildJsonSchema` throw a plain `Error` instead of one of the four typed errors, which strays from "throws exactly one of four typed errors". The case cannot happen with a valid case (CASE-027), but the comment wrongly cites AI-050, which covers OpenRouter statuses, and test openrouter.provider.spec.ts:496 locks this behaviour in (openrouter.provider.ts:52-54).
- AI-003 OK: the key is used only in the Authorization header, and no error, log or result carries it (openrouter.provider.ts:66).
- AI-004 OK: one `fetch` per call and no retry loop (openrouter.provider.ts:63).
- AI-040 OK: `response_format` is `json_schema` with `strict: true`, plus `provider: { require_parameters: true, data_collection: 'deny' }` (openrouter.provider.ts:109-120).
- AI-041 / AI-042 / AI-043 OK: the JSON Schema is built per turn from the Zod schemas with `allowedIds` and `nullAllowed`, without the `$schema` keyword (openrouter.provider.ts:98-102).
- AI-044 OK: one surrounding fence (`json` or no info string) is removed, and anything else that is not JSON is unusable (openrouter.provider.ts:163, 242-247).
- ENG-030 OK: the parsed answer must match the fixed phase schema or it is `AiUnusableAnswerError`, and the ids are left to the engine as AI-002 allows (openrouter.provider.ts:166-172).
- AI-045 OK: tokens and `cost` are taken from the provider's `usage` and are null when absent or invalid; with no answer they are null and `model` is the requested one (openrouter.provider.ts:189-221).
- OPS-011 OK: `durationMs` runs from just before the fetch to the answer or error, and `model` is the one the provider reports (openrouter.provider.ts:55, 210-215, 223-225).
- 3.4 OK: the timer covers the fetch and the body read; 408 is a timeout, 402 is credit exhausted, 429 / 5xx / network failure are unavailable, and an empty, refused or cut-short HTTP 200 is unusable (openrouter.provider.ts:58, 84-86, 154-162, 177-187).
- AI-050 OK: every other status, including the code of an `error` inside an HTTP 200, gives `AiUnavailableError` with that status for the call log (openrouter.provider.ts:139-144, 184-186).
- AI-051 OK: the error body is cancelled unread, and the provider writes nothing to the server log (openrouter.provider.ts:73-74, 38-40).
- AI-051 WARNING: the errors carry no answer length, so the engine cannot log "the length of the answer" that AI-051 allows; this is a gap for the engine step, not a broken rule (openrouter.provider.ts:133).
- AI-052 OK: error messages are fixed, and no provider text reaches an error or a result (openrouter.provider.ts:75, 133).
- PRIV-001 OK: no prompt, player text or model answer is logged (openrouter.provider.ts:38-40).
- PRIV-002 OK: only the system and user messages are sent, with no `user` field and no game or user id, and only to providers with `data_collection: 'deny'` (openrouter.provider.ts:104-108, 120).
- SEC-004 OK: the key and the model come in through `OpenRouterSettings` from the config module (openrouter.provider.ts:22-29).
- Section 0 / 0.1 OK: English throughout, `trim() === ''` tests emptiness and measures no length, and the timeout comes from the injected settings (openrouter.provider.ts:58, 157-159).

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
