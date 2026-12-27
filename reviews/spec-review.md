I compared `origin/main...HEAD` on branch fix/i1-demo and reviewed 3 files. There are no uncommitted changes.

### docs/demo-checklist.md

No rule applies.

### frontend/src/components/game/TurnInput.spec.ts

- API-050 OK: the existing test "API-050, API-051" still checks that a failed turn keeps the typed text (TurnInput.spec.ts:46), and the new keyboard tests do not weaken it.
- API-057 OK: the counter and limit tests still use `game.playerTextMax` and the `maxLength` prop, with no hard-coded limit (TurnInput.spec.ts:83-111).
- 0.1 OK: the new `setTouch` helper and the keyboard tests (TurnInput.spec.ts:30-33, 132-168) hard-code no configuration value.

### frontend/src/components/game/TurnInput.vue

- API-050 OK: `onEnter` only calls the existing `send()`, which clears `text` only after a successful turn and leaves it unchanged in the `catch` branch (TurnInput.vue:46-53, 62-68).
- API-051 OK: the error is still shown with `messageFor(errorCode)`, chosen from `code` and never from the API's `message` (TurnInput.vue:75-77).
- API-052 / ENG-062 OK: the template still renders text with `{{ }}` only and has no `v-html` (TurnInput.vue:71-122).
- API-057 OK: a key press can only send through `send()`, which is guarded by `canSend`, so code points after trimming are still checked against `props.maxLength` (TurnInput.vue:30-37, 62-68).
- 0.1 OK: the new key handler reads no configuration value and hard-codes none; `(pointer: coarse)` is a media query, not a constant of 0.1 (TurnInput.vue:64).
- ENG-023 OK: Enter calls the same `send()`, which returns early while `pending` is true, so a key press cannot start a second turn (TurnInput.vue:36-37).
- OPS-038 OK: `/home/buzzy/Projects/CasePrompt/scripts/review.mjs` and `/home/buzzy/Projects/CasePrompt/.github/workflows/spec-review.yml` both exist.

```json
{"blockers": 0, "missingTests": 0, "warnings": 0, "verdict": "PASS"}
```
