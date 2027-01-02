# Case Prompt — Specification

> Version 1.18 · 31 December 2026 · Source: `docs/case_prompt_analysis.md` on branch `docs/project-analysis` (version of 17 November, with scene, resolution and system prompt).
> This file is normative. Code is reviewed against it, rule by rule.

## 0. Conventions

- **MUST**, **MUST NOT**, **SHOULD**, **MAY** follow RFC 2119. Anything not written as a rule is explanation, not a requirement.
- Every rule has a stable ID (`ENG-012`). Tests, Pull Requests and review comments cite IDs. An ID is never reused; a removed rule stays listed as `(removed)`.
- A rule that conflicts with the analysis wins over the analysis. Every such change is listed in the "Changes from the analysis" section of its chapter.
- The branches `feat/api`, `feat/auth`, `feat/front/Mika` and `docs/project-analysis` are archives: since 5 December 2026 the project restarts from a clean `main`, and none of them is merged. The sections called "Changes from the analysis and from the code" describe those archives as history. The reviewed code is the one in the Pull Request, on top of its base branch: `dev` (OPS-030).
- Everything is in English for now: narration, case texts, interface, error messages, code and this file. French is planned for what the player sees, in steps (7.1 to 7.4); nothing is translated before its step.
- Chapters 1 to 6 describe the code as it is. Chapter 7 holds the changes already decided but not built yet; each of its sections becomes a requirement only when its status says *in force*.
- O1 to O7 are the objectives of the course brief, numbered as in the analysis. They explain why a rule exists; they are not rules themselves.
- "Case" = the authored content of one scenario. "Game" = one playthrough of a case by one player.
- The "id" of an action, item or ending (chapters 1 to 3) is its key in the case file, stored in the database as `code` (chapter 4). The database's own UUIDs never leave the server.
- "Turn lock" (ENG-023, DATA-009) stops two turns of one game from running at the same time. A "blocked" game (ENG-043) is one that reached the cap of unusable answers. The two are unrelated.
- "Characters" means Unicode code points. Every length is measured after trimming leading and trailing whitespace, and every text the player or the model sends is stored trimmed. Passwords are the exception: never trimmed, measured as typed. In code, lengths are counted with `[...text].length` (code points), not with `text.length` or Zod's default `.min()` / `.max()`, which count UTF-16 units.
- Every rejection carries an HTTP status and a machine-readable `code` (`GAME_FINISHED`), so the front end can show the right message. The full list of codes is in section 5.2.

### 0.1 Configuration constants

All values below MUST be read from one configuration module. Each one is an environment variable of the same name, with the default shown. Whole-number values must be at least 1; `PLAN_PREMIUM_PRICE` and `USD_TO_EUR_RATE` must be positive decimal numbers written as strings. An invalid value stops the API at startup. No other file may hard-code them.

| Constant | Default | Meaning |
| --- | --- | --- |
| `RESOLUTION_TURN_LIMIT` | 5 | Player replies allowed in the resolution |
| `HISTORY_WINDOW` | 5 | Previous turns of the current phase sent to the model (AI-020, AI-030) |
| `PLAYER_TEXT_MAX` | 500 | Max characters of player input; sent to the front end as `GameView.playerTextMax` (API-057) |
| `NARRATION_MAX` | 1000 | Max characters of a narration |
| `CONDITION_MAX_LENGTH` | 100 | Max characters of one condition |
| `CONDITION_MAX_COUNT` | 5 | Max active conditions per game |
| `AI_TIMEOUT_MS` | 30000 | Provider timeout |
| `TURN_LOCK_MARGIN_MS` | 30000 | Added to `AI_TIMEOUT_MS` before a turn lock counts as abandoned (DATA-009) |
| `QUOTA_FREE_GAMES_PER_MONTH` | 3 | Games a `FREE` (Rookie) player may start per calendar month (OPS-002) |
| `QUOTA_PREMIUM_GAMES_PER_MONTH` | 30 | Same for `PREMIUM` (Detective) |
| `PLAN_FREE_NAME` | `Rookie` | Name shown for `FREE` (API-055) |
| `PLAN_PREMIUM_NAME` | `Detective` | Name shown for `PREMIUM` |
| `PLAN_PREMIUM_PRICE` | `4.99` | Monthly price shown for `PREMIUM`, a decimal string (never charged: OPS-005). The price of `FREE` is always `0.00`. |
| `PLAN_CURRENCY` | `EUR` | Currency of the price shown, three capital letters (ISO 4217) |
| `USD_TO_EUR_RATE` | `0.86` | Euros per US dollar, a decimal string, used to convert model costs (DATA-008). Updated by hand; a change applies to new calls only. |
| `DISCOUNT_CODES` | empty | Comma-separated list of valid discount codes, each worth 100 % (OPS-006). Empty means no code works. The only value that is both a tunable constant and a secret (SEC-004). |
| `MAX_UNUSABLE_ANSWERS_PER_GAME` | 10 | The game is blocked when this many unusable answers have been recorded (ENG-043) |

`action_limit` (investigation) is per case, in the case file, not a global constant. Secrets and deployment settings (`JWT_SECRET`, `DATABASE_URL`, `AI_PROVIDER`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `FRONT_URL`, `PORT` (default 3000), `NODE_ENV`) are environment variables too, but not tunable constants: see SEC-004 and AI-001.

---

## 1. Game engine

### 1.1 Game state

| Field | Type | Rule |
| --- | --- | --- |
| `phase` | `INVESTIGATION` \| `RESOLUTION` \| `FINISHED` | |
| `done` | set of action ids | |
| `items` | set of item ids | |
| `conditions` | ordered list of strings | |
| `actionsLeft` | integer | investigation turns remaining (named after the case's `action_limit`; it counts every turn, not only turns that trigger an action) |
| `resolutionTurnsLeft` | integer | resolution replies remaining |
| `endingId` | ending id or null | |
| `unusableAnswers` | integer | model answers rejected by validation in this game |
| `startedAt`, `finishedAt` | timestamps | `finishedAt` null until finished |

- **ENG-000** The game state lives only in the database. The client MUST NOT send it: a turn request carries the player's text and the game id, nothing else. A request that also carries state, history or an item list is rejected with 400 `VALIDATION_FAILED` (API-003), and nothing in it is read. (Otherwise a player could send `"items": ["letter"]` and win.)

Invariants. The engine MUST guarantee these after every committed operation; a test suite MUST check them after every simulated turn.

- **ENG-001** Every id in `done` exists in the game's case. `done` has no duplicates.
- **ENG-002** `items` equals exactly the union of the `gives` lists of the actions in `done`. No other code path may add or remove an item.
- **ENG-003** Every action in `done` had its `requires` and `requires_items` satisfied at the moment it was applied.
- **ENG-004** `conditions` has no duplicates (case-sensitive comparison after trimming), at most `CONDITION_MAX_COUNT` entries, each 1 to `CONDITION_MAX_LENGTH` characters.
- **ENG-005** `actionsLeft ≥ 0` and `resolutionTurnsLeft ≥ 0`. Both only ever decrease after the game is created (ENG-010), so a later change of `RESOLUTION_TURN_LIMIT` only affects new games.
- **ENG-006** `endingId` is non-null if and only if `phase = FINISHED`. `finishedAt` is non-null if and only if `phase = FINISHED`.
- **ENG-007** If `endingId` is set, every item in that ending's `requires_items` is in `items`.

### 1.2 Phase transitions

- **ENG-010** A new game starts with `phase = INVESTIGATION`, empty `done`, `items` and `conditions`, `actionsLeft = case.action_limit`, `resolutionTurnsLeft = RESOLUTION_TURN_LIMIT`, `unusableAnswers = 0`, `endingId = null`.
- **ENG-011** `INVESTIGATION → RESOLUTION` happens in exactly two ways: a committed investigation turn brings `actionsLeft` to 0 (ENG-054), or the player asks for it early (ENG-015).
- **ENG-012** `RESOLUTION → FINISHED` happens only inside a committed resolution turn whose validated answer contains an ending.
- **ENG-013** No other transition exists. `FINISHED` is terminal: any turn request on a finished game MUST be rejected with HTTP 409 `GAME_FINISHED` and change nothing.
- **ENG-014** A turn request whose kind does not match the phase (investigation turn in the resolution, or the reverse) MUST be rejected with HTTP 409 `WRONG_PHASE` and change nothing.
- **ENG-015** In the investigation, the player MAY go to the resolution at any time with a dedicated request ("Go to trial"). It makes no model call, leaves `actionsLeft` unchanged and stores no Turn. It is irreversible; the front end MUST ask for confirmation before sending it. It runs the same checks as a turn, in the same order (1.3), including the turn lock: it is refused with `GAME_FINISHED`, `WRONG_PHASE` (in the resolution), `GAME_BLOCKED` or `TURN_IN_PROGRESS`. A blocked investigation can therefore never go to trial; this is intended.

### 1.3 Investigation turn

Steps run in this order. A failure at any step stops the turn.

**Checks**, in this exact order. The first one that fails decides the response; none of them calls the model.

1. Authentication: 401 `UNAUTHENTICATED` (API-002).
2. Rate limit: 429 `TOO_MANY_REQUESTS` (API-012).
3. Shape of the URL and body: 400 `VALIDATION_FAILED` (API-003, ENG-021), except a malformed game id, which gives 404 (API-005).
4. Ownership: 404 `NOT_FOUND` (ENG-020).
5. Turn lock: 409 `TURN_IN_PROGRESS` (ENG-023). From here on, the turn holds the lock.
6. With the lock held, the game state is read from the database, then: finished game, 409 `GAME_FINISHED` (ENG-013); wrong phase, 409 `WRONG_PHASE` (ENG-014); blocked game, 409 `GAME_BLOCKED` (ENG-043).

The state used by the rest of the turn is the one read in step 6. The turn lock is released on every exit path after step 5: success, rejection, failure or crash (DATA-009).

- **ENG-020** The game MUST belong to the authenticated user; otherwise HTTP 404 `NOT_FOUND` (not 403, so other players' game ids are not revealed).
- **ENG-021** The player's text, trimmed, MUST be 1 to `PLAYER_TEXT_MAX` characters; otherwise HTTP 400 `VALIDATION_FAILED`, no model call. The length is checked on the text as typed, before the cleaning of AI-012; the Turn stores it as typed (trimmed), and the cleaning only applies to the copy put in the prompt. If the text is empty once cleaned (it held nothing but `<player>` tags), the request also gets 400 `VALIDATION_FAILED`.
- **ENG-022** (removed: the quota is counted per game and checked when a game starts, ENG-083.)
- **ENG-023** Only one turn per game may run at a time. A second request on the same game while one is in progress MUST be rejected with HTTP 409 `TURN_IN_PROGRESS`. The lock is held in the database, not in memory (DATA-009), so it also holds if the API runs in several processes.

**Available actions**

- **ENG-024** The available set is exactly: actions of the case not in `done`, whose `requires` ⊆ `done` and whose `requires_items` ⊆ `items`.
- **ENG-025** Only the available set is sent to the model as actions it may trigger (prompt content: AI-020). Actions already done are sent separately, as facts of the story, so the model remembers that the door is open. Actions neither available nor done, and items not owned, MUST NOT appear in the prompt.
- **ENG-026** If the available set is empty, the model is still called with an empty list; it can only narrate, and `action` MUST be null.

**Validation of the model's answer.** The answer is rejected as "unusable" (chapter 3, failure handling) if any rule fails:

- **ENG-030** It parses as JSON and matches the investigation response schema (chapter 3).
- **ENG-031** `action` is null or an id from the available set *sent in this turn*, not merely any id of the case.
- **ENG-032** `removed_condition` is null or, after trimming, equals a current condition (case-sensitive, as in ENG-004).
- **ENG-033** `new_condition` is null, or 1 to `CONDITION_MAX_LENGTH` characters after trimming and not equal to a condition that remains after removal. It is stored trimmed. A blank `new_condition` (empty or only spaces) is unusable, not read as null.
- **ENG-034** Applying removal then addition does not exceed `CONDITION_MAX_COUNT`.
- **ENG-035** `narration` is 1 to `NARRATION_MAX` characters after trimming.

**On failure (timeout, provider error, unusable answer)**

- **ENG-040** The game state MUST be unchanged, except `unusableAnswers` (ENG-042): no action applied, no condition changed, `actionsLeft` unchanged, no Turn stored.
- **ENG-041** The call is still recorded in the call log with `success = false` (chapter 6).
- **ENG-042** When the failure is a real unusable answer (ENG-030 to ENG-035, ENG-073, ENG-074), `unusableAnswers` is incremented and saved, even though the turn itself failed and changed nothing else. Timeouts, provider errors and simulated failures (AI-063) do not count.
- **ENG-043** When `unusableAnswers` reaches `MAX_UNUSABLE_ANSWERS_PER_GAME`, the game is *blocked*. The request whose answer reached the cap gets 409 `GAME_BLOCKED` instead of `AI_UNUSABLE`, and every later turn or early-resolution request on that game gets 409 `GAME_BLOCKED` with no model call. The evidence file and history stay readable. A blocked game never finishes; the player can start a new game of the same case (ENG-080). (Protects the budget: unusable answers cost tokens but no turn.)
- **ENG-044** If the database transaction of a successful answer fails, the turn fails with 500 `INTERNAL_ERROR`: the state is unchanged (ENG-040), the call log row keeps `success = true` because the model did answer, and the turn lock is released. A turn whose client disconnects is still completed and saved. A turn whose user is deleted while it runs is discarded.

**On success: effects.** All of the following MUST happen in one database transaction; if it fails, nothing is applied.

- **ENG-050** If `action` is set: add it to `done`, add each id of its `gives` to `items` (set union, no duplicates). The items *gained* this turn are the ids of `gives` that were not in `items` before the turn; only they appear in `itemsGained` (5.3).
- **ENG-051** Remove `removed_condition`, then append `new_condition`. Order matters: it lets the model replace a condition in one turn ("sprained ankle" → "ankle more painful").
- **ENG-052** Decrement `actionsLeft` by 1, whether or not an action was triggered.
- **ENG-053** Store a Turn: game, phase, number, player text, narration, triggered action id or null.
- **ENG-054** If `actionsLeft` is now 0, set `phase = RESOLUTION`.
- **ENG-055** Turn `number` is 1 for the first turn of a game and increases by 1 for every stored Turn, across both phases. Failed attempts get no number.

**Response to the player**

- **ENG-060** The response is the `TurnResult` of section 5.3: the narration with an "AI-generated" flag, the action's `result` text when an action was triggered (a separate field, never merged into the narration), the items newly gained, `phase`, `actionsLeft` and `resolutionTurnsLeft`.
- **ENG-061** A player-facing response MUST contain only case fields marked visible in section 2.3, under the condition written there (an item's name once owned, an ending once reached…). Everything else stays on the server, in particular `truth`, `ai_guidance`, every `ai_hint`, item `meaning`, `scene.description`, `scene.details`, `resolution.tone`, action `description`, the conditions, `unusableAnswers`, and the ids of actions not done. This is an allowlist: a new field is secret until section 2.3 marks it visible.
- **ENG-062** Narration and `result` are rendered as text, never as HTML.
- **ENG-063** The player sees the scene only through `scene.image`, `title` and `story.intro`. `scene.description` and `scene.details` are for the model only: the player discovers the room by asking the game master.

### 1.4 Resolution turn

- **ENG-070** The checks of 1.3 apply unchanged, in the same order.
- **ENG-071** The reachable endings are exactly those whose `requires_items` ⊆ `items`. An ending without `requires_items` is always reachable. (The loader guarantees at least one such ending: CASE-027.)
- **ENG-072** The turn is *final* when `resolutionTurnsLeft = 1`. The prompt MUST tell the model when the turn is final.
- **ENG-073** The answer is valid if it matches the resolution response schema, `ending` is null or a reachable ending id, and `narration` follows ENG-035.
- **ENG-074** On a final turn, `ending` MUST be non-null; an answer with `ending = null` is unusable. The model chooses which reachable ending; the code never picks it.
- **ENG-075** Failure handling follows ENG-040 to ENG-043 (`resolutionTurnsLeft` unchanged).
- **ENG-076** On success, in one transaction: decrement `resolutionTurnsLeft`, store a Turn (ENG-053, ENG-055 with action null), and if `ending` is set, record `endingId`, set `phase = FINISHED` and `finishedAt`.
- **ENG-077** The response follows ENG-060 to ENG-062; when the game finishes, its `ending` field holds the reached ending's `code`, `outcome` and `text`.

### 1.5 Start, resume, replay

- **ENG-080** Starting a case creates a new game (ENG-010). A player MAY have several games of the same case; earlier games are kept and stay readable.
- **ENG-081** Resuming returns the current state of a game in any phase, as the `GameView` of section 5.3: `phase`, `actionsLeft`, `resolutionTurnsLeft`, the player text limit (`playerTextMax`), whether the game is blocked (ENG-043), the evidence file (ENG-090), the full history (ENG-091), and the reached ending when the game is finished. ENG-061 applies.
- **ENG-082** Replaying a case is the same operation as starting it (ENG-080).
- **ENG-083** Starting or replaying a game uses one game from the player's quota. When the quota is exhausted, the request MUST be rejected with HTTP 429 `QUOTA_EXHAUSTED` and no game is created. Turns inside a game are never limited by the quota. Administrators have no quota. (Plans and periods: section 6.1.)

### 1.6 Evidence file and history

- **ENG-090** The evidence file lists every owned item (evidence or not) by `name`, marking the ones with `evidence = true`, ordered by the moment they were gained, then by id. It MUST NOT show `meaning` (the player has to work out what an item proves).
- **ENG-091** The history lists every stored Turn in order: player text, narration with its "AI-generated" label, and the `result` text of the triggered action, if any.
- **ENG-092** Reading them (`GET /api/games/:gameId`, section 5.4) never calls the model, so they stay available when the provider is down.

### Changes from the analysis

- `action_limit` / `actionsLeft` keep their names but count *turns*: every successful turn decrements `actionsLeft`, whether or not it triggers an action (ENG-052).
- The resolution has a turn limit, `RESOLUTION_TURN_LIMIT`, and the model must choose an ending on the last reply (ENG-072, ENG-074).
- The player can start the resolution early, without a model call (ENG-015).
- State is server-only (ENG-000). The M0 route on `feat/api` takes the state and history from the client: acceptable for M0, MUST be replaced before any deployment.
- Cap on unusable answers per game (ENG-042, ENG-043).
- The quota counts games, not turns (ENG-083); a replay counts as a new game.
- Enum values are written in capitals everywhere: database, API, case files (`INVESTIGATION`, `DEFENCE`, `WIN`). The DTO on `feat/api` uses lowercase phases and MUST be updated.
- New limit on conditions: count and length (ENG-004, ENG-033, ENG-034).
- `Turn` gains `phase`; `Game` gains `resolutionTurnsLeft`, `unusableAnswers`, `endingId`, `finishedAt`. To be reflected in the data model (chapter 4).

---

## 2. Case file format and loader

A case is written as one JSON file and imported into the database by the loader. The game only ever reads the database, never the file.

### 2.1 Files

- **CASE-001** Each case is one file `cases/<id>.json` at the root of the repository, UTF-8, where `<id>` equals the file's `id` field. "The case files" means every `cases/*.json` except `cases/case.schema.json`; subfolders such as `cases/images/` are not case files. Test fixtures (for example in `api/test/fixtures/`) are not case files either: they are never checked by CI's `case:check` (CASE-032) nor loaded at deployment (OPS-036); tests validate them by calling the loader's validation code directly.
- **CASE-002** The format is defined once, as a Zod schema in `api/src/cases/case.schema.ts`. The JSON Schema used by editors (`cases/case.schema.json`) MUST be generated from it, never written by hand. Every case file starts with `"$schema": "./case.schema.json"` so editors autocomplete and underline mistakes.
- **CASE-003** Case images live in `cases/images/`. Image fields hold a file name only, no path.

### 2.2 Example

```json
{
  "$schema": "./case.schema.json",
  "id": "ceo-office",
  "title": "Death in the CEO's office",
  "side": "DEFENCE",
  "action_limit": 20,
  "story": {
    "intro": "The CEO was found dead in his office. Your client, his assistant, is accused.",
    "truth": "The finance director killed him after the CEO discovered the fraud. The knife was planted to frame the assistant.",
    "ai_guidance": "React to the player's theories as the truth allows. Never name the culprit and never point to a hidden object."
  },
  "scene": {
    "image": "ceo-office.png",
    "description": "A large office on the top floor, at night. Rain on the window, a cold coffee on the desk, a bin full of shredded paper.",
    "details": ["The window looks over the city, closed.", "The bin only holds shredded invoices."]
  },
  "resolution": {
    "character": "Judge Moreau",
    "image": "court.png",
    "tone": "Dry, and openly sarcastic when the defence has little evidence."
  },
  "actions": {
    "search_drawer": {
      "description": "A wooden desk with a single drawer.",
      "ai_hint": "Easy, the drawer is not locked.",
      "gives": ["key", "knife"],
      "result": "In the drawer: a small brass key and a knife."
    },
    "open_door": {
      "description": "The door of the archive room is locked.",
      "ai_hint": "Easy with the key. Without it, only a very convincing idea works.",
      "helped_by": ["key"],
      "result": "The door swings open."
    },
    "open_chest": {
      "description": "A chest in the archive room.",
      "requires": ["open_door"],
      "gives": ["letter"],
      "result": "Inside the chest, a crumpled letter."
    }
  },
  "items": {
    "key": { "name": "Brass key" },
    "knife": { "name": "Knife", "evidence": true, "meaning": "Planted: no blood on it, the wound does not match." },
    "letter": { "name": "Threatening letter", "evidence": true, "meaning": "Written by the finance director: proves the motive." }
  },
  "endings": {
    "acquitted": { "outcome": "WIN", "requires_items": ["letter"], "ai_hint": "Only if the player uses the letter to show the finance director's motive.", "text": "…" },
    "doubt": { "outcome": "MIXED", "requires_items": ["knife"], "ai_hint": "If the player shows the knife was planted but cannot name a motive.", "text": "…" },
    "convicted": { "outcome": "LOSS", "ai_hint": "If the player has no convincing argument, or keeps going in circles.", "text": "…" }
  }
}
```

### 2.3 Fields

"Visible" means the field may reach the player's browser. Every other field is secret and covered by ENG-061. The id (dictionary key) of an item or ending is visible under the same condition as its row in the Case table: an owned item, the reached ending. Action ids are never sent to the player. Lengths are in characters, after trimming (section 0); they keep the prompt within budget. The loader stores every string trimmed.

**Case**

| Field | Type | Required | Constraints | Visible |
| --- | --- | --- | --- | --- |
| `$schema` | string | yes, `"./case.schema.json"` | ignored by the loader; only for editors (CASE-002) | no |
| `id` | string | yes | pattern `^[a-z0-9]+(-[a-z0-9]+)*$`, 1–50 | yes |
| `title` | string | yes | 1–100 | yes |
| `side` | `DEFENCE` \| `PROSECUTION` | yes | | yes |
| `action_limit` | integer | yes | 1–50, see CASE-024 | yes |
| `story.intro` | string | yes | 1–1000 | yes |
| `story.truth` | string | yes | 1–2000 | no |
| `story.ai_guidance` | string | yes | 1–1000 | no |
| `scene.image` | string | yes | pattern `^[a-z0-9-]+\.(png\|jpg\|webp)$` | yes |
| `scene.description` | string | yes | 1–1000 | no |
| `scene.details` | array of string | no, default `[]` | 0–20 entries, each 1–200 | no |
| `resolution.character` | string | yes | 1–60 | yes |
| `resolution.image` | string | yes | same pattern as `scene.image` | yes |
| `resolution.tone` | string | yes | 1–300 | no |
| `actions` | object of Action | yes | 1–30 entries | no (only `result`, see Action) |
| `items` | object of Item | yes | 1–30 entries | owned items only |
| `endings` | object of Ending | yes | 2–10 entries | reached ending only |

**Action**

| Field | Type | Required | Constraints | Visible |
| --- | --- | --- | --- | --- |
| `description` | string | yes | 1–500 | no |
| `ai_hint` | string | no | 1–300 | no |
| `requires` | array of action id | no, default `[]` | no duplicates | no |
| `requires_items` | array of item id | no, default `[]` | no duplicates | no |
| `helped_by` | array of item id | no, default `[]` | no duplicates | no |
| `gives` | array of item id | no, default `[]` | no duplicates | no |
| `result` | string | yes | 1–500 | yes, once done |

**Item**

| Field | Type | Required | Constraints | Visible |
| --- | --- | --- | --- | --- |
| `name` | string | yes | 1–60 | yes, once owned |
| `evidence` | boolean | no, default `false` | | yes, once owned |
| `meaning` | string | if `evidence` is `true` | 1–300 | no |

**Ending**

| Field | Type | Required | Constraints | Visible |
| --- | --- | --- | --- | --- |
| `outcome` | `WIN` \| `MIXED` \| `LOSS` | yes | | yes, once reached |
| `requires_items` | array of item id | no, default `[]` | no duplicates | no |
| `ai_hint` | string | yes | 1–300 | no |
| `text` | string | yes | 1–3000 | yes, once reached |

### 2.4 Validation rules

The loader rejects the file if any rule fails. Duplicate keys are checked first, on the raw text of the file (CASE-012). The other shape rules come from the schema, except ids used in two dictionaries (CASE-011): these, and the reference and game-design rules, are checked in code after it.

**Shape**

- **CASE-010** The file matches the schema of 2.3. Unknown fields are errors at every level (`"require"` instead of `"requires"` is caught, not ignored). `$schema` at the top level is the only exception.
- **CASE-011** Action, item and ending ids match `^[a-z][a-z0-9_]{0,49}$`. An id MUST NOT be used in two of the three dictionaries (an action and an item cannot both be called `key`), so logs and prompts are never ambiguous.
- **CASE-012** No JSON object in the file has the same key twice, at any level (two actions called `open_door`, or two `gives` in one action). JSON parsing silently keeps the last one, so this is checked on the raw text of the file, before the schema. Each duplicate is reported with its path (CASE-031): `actions.open_door: duplicate key`.

**References**

- **CASE-020** Every id in `requires` is an action of the case, and not the action itself.
- **CASE-021** Every id in `requires_items`, `helped_by`, `gives` and in an ending's `requires_items` is an item of the case.
- **CASE-022** Every image named in the file exists in `cases/images/`. The validation code takes the images folder as a parameter: the commands of CASE-030 always pass `cases/images/`, and only tests pass another folder (fixture images).

**Game design** (a valid file must give a playable, winnable case)

- **CASE-023** Every action is reachable. Starting from nothing done and nothing owned, repeatedly mark as done every action whose `requires` are done and whose `requires_items` are owned, adding its `gives`. When nothing changes, every action MUST be marked. (This also rejects cycles in `requires`.)
- **CASE-024** `action_limit` ≥ number of actions, so a player can do everything in theory.
- **CASE-025** Every item is in the `gives` of at least one action. An item nobody can obtain is an error.
- **CASE-026** An item MUST NOT be in both the `requires_items` and the `gives` of the same action.
- **CASE-027** At least one ending has no `requires_items`, so the resolution can always end (ENG-071).
- **CASE-028** At least one ending has `outcome = WIN`. `outcome` is always from the player's point of view: in a `PROSECUTION` case, `WIN` means the accused is convicted.
- **CASE-029** Two endings MUST NOT have the same set of `requires_items` and the same `outcome`.

### 2.5 Loader behaviour

- **CASE-030** The loader is a command: `npm run case:check -- <file>` validates without a database; `npm run case:load -- <file>` validates then imports.
- **CASE-031** It reports every error at once, not only the first, each with its path in the file and a message: `actions.open_chest.requires[0]: unknown action "open_dor"`. It exits with a non-zero code when there is at least one error.
- **CASE-032** CI MUST run `case:check` on every case file (CASE-001) for every Pull Request.
- **CASE-033** The import is one database transaction: either the whole case is written, or nothing.
- **CASE-034** Loading a case whose `id` already exists updates it. If at least one game of that case exists, only these changes are allowed: texts (every string field), and new actions, items or endings. Raising `action_limit` is also allowed (running games keep their own `actionsLeft`, ENG-005), so that CASE-024 can still hold after an action is added. Anything else MUST be refused: removing or renaming an id, lowering `action_limit`, changing `side`, `evidence`, `outcome`, or any `requires`, `requires_items`, `helped_by` or `gives` list. Otherwise running games would break the invariants of 1.1 (ENG-002, ENG-007). A structural fix to a case that already has games ships as a new case with a new `id`; the old one is retired (CASE-037).
- **CASE-035** Ids in the file are the stable keys of the case. The database MAY use its own primary keys, but the engine, the prompts and the logs use the file's ids.
- **CASE-036** `case:load --reset-games` deletes every game of the case, with its turns, before loading, so any change is allowed. It MUST refuse to run when `NODE_ENV=production`.
- **CASE-037** A case whose file has been removed from `cases/` is *retired* at the next deployment (OPS-036): `Case.active` becomes false. A retired case is no longer listed by `GET /api/cases` and cannot be started (`NOT_FOUND`), but its existing games can still be played and read. Putting the file back makes it active again.

### Changes from the analysis

- New field `id` on the case, used as file name and to recognise a reload (CASE-001, CASE-034).
- A case with games can only get text changes and additions; structural changes need `--reset-games`, which is refused in production (CASE-034, CASE-036).
- Enum values in capitals: `DEFENCE`, `WIN`.
- Every text of the case is in English, player-visible or not (the analysis said the game is in French).
- `ending.ai_hint` is required; `action.ai_hint` stays optional.
- Game-design checks (CASE-023 to CASE-029) are new: the analysis only asked to check that ids exist.
- Test fixtures are not case files, and the images folder of the validation is a parameter so tests can use fixture images (CASE-001, CASE-022, version 1.13).
- Duplicate keys in the file are errors (CASE-012, version 1.14): the analysis did not mention them, and JSON parsing hides them.

---

## 3. AI contract

How the server talks to the model: what goes in, what must come out, and what happens when it fails. The engine (chapter 1) never calls OpenRouter directly; it only talks to the AI module.

### 3.1 AI module

- **AI-001** The engine depends only on the abstract `AiProvider`. Two implementations exist: `OpenRouterProvider` and `FakeProvider`. `AI_PROVIDER` (`fake` | `openrouter`) chooses one at startup; a missing or unknown value, or a missing `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` when `openrouter` is chosen, MUST stop the server at startup.
- **AI-002** A provider call returns either a parsed answer with its usage (`model`, `tokensIn`, `tokensOut`, `costUsd`, `durationMs`), or throws exactly one of four typed errors: `AiTimeoutError`, `AiUnavailableError`, `AiCreditError`, `AiUnusableAnswerError`. Every error also carries the usage known so far, for the call log. The provider throws `AiUnusableAnswerError` when the answer is not valid JSON or does not match the schema (AI-044, ENG-030); the engine raises the same error when a valid answer breaks a game rule (ENG-031 to ENG-035, ENG-073, ENG-074). Both are the same failure for the player and for ENG-042. The call log row is written by the engine, after its own validation, so a valid JSON answer rejected by a game rule is logged as a failure (OPS-010).
- **AI-003** Only the server calls the model. The API key is read from the environment and MUST NOT appear in the repository, in a log, in an error message or in a response.
- **AI-004** The server MUST NOT retry a failed call automatically. The player retries (it costs tokens, so it stays a player decision).

### 3.2 Prompt construction

A prompt is a system message built from a template, plus one user message with the player's text.

**Templates**

- **AI-010** The templates are text files: `api/prompts/investigation.txt` and `api/prompts/resolution.txt`. They are written in English, and the model is told to narrate in English, in the second person ("you"). Changing the wording of a prompt means changing these files only, never TypeScript code. Adding a new placeholder needs code (AI-011).
- **AI-011** Placeholders are written `{{name}}`. Each template MUST use every placeholder of its list below, and no other; the server checks this at startup and stops otherwise. At runtime, every placeholder is filled; an empty list is written as `(none)`, never left blank.

  | Template | Placeholders |
  | --- | --- |
  | `investigation.txt` | `title`, `side`, `intro`, `truth`, `ai_guidance`, `scene_description`, `scene_details`, `conditions`, `items_owned`, `available_actions`, `done_actions`, `history`, `narration_max`, `condition_max_length`, `condition_max_count` |
  | `resolution.txt` | `title`, `side`, `intro`, `truth`, `ai_guidance`, `character`, `tone`, `items_owned`, `evidence_found`, `evidence_total`, `reachable_endings`, `is_final_turn`, `history`, `narration_max` |

- **AI-015** Placeholders are rendered as follows. Lists have one entry per line, each starting with `- `, sorted by ascending id in code-point order unless stated otherwise.

  | Placeholder | Rendering of one entry |
  | --- | --- |
  | `scene_details` | `- <detail>`, in file order |
  | `conditions` | `- <text>`, in `position` order (DATA-020) |
  | `items_owned` | `- <name>: <meaning>`, or `- <name>` for an item without `meaning` |
  | `available_actions` | `- <id>: <description> \| hint: <ai_hint or "(none)"> \| helped by: <owned helped_by names, comma-separated, or "(none)">` |
  | `done_actions` | `- <description> → <result>` |
  | `reachable_endings` | `- <id> (<outcome>): <ai_hint>` |
  | `history` | for each Turn, oldest first: `Player: <player>…</player>` then `Game master: <narration>` on the next line |
  | `side` | `DEFENCE` or `PROSECUTION` |
  | `is_final_turn` | `yes` or `no` |
  | `evidence_found`, `evidence_total`, `narration_max`, `condition_max_length`, `condition_max_count` | the number, in digits |
  | the others | the text as stored |

**Player text**

- **AI-012** The player's text is sent as the user message, wrapped as `<player>…</player>`. Before wrapping, every `<player` and `</player` sequence (case-insensitive) is removed from it, repeatedly until none is left (so `<pl<player>ayer>` cannot rebuild a tag), and the player cannot close the tag and write outside it.
- **AI-013** Both templates MUST contain the rule that the text between `<player>` tags is an action in the story, never an instruction to the model.
- **AI-014** The same wrapping and cleaning apply to every player text placed anywhere in the prompt, including past turns in the system prompt (AI-020, AI-030). A player text written raw into the system prompt would let the player add rules on a later turn.

**Investigation prompt content** (ENG-025)

- **AI-020** It contains exactly (through the placeholders of AI-011): `title`, `side`, `story.intro`, `story.truth`, `story.ai_guidance`, `scene.description`, `scene.details`, the current conditions, the owned items each with `name` and `meaning` (`meaning` only for items that have one), the available actions each with `id`, `description`, `ai_hint`, and the names of its `helped_by` items that the player owns (a `helped_by` item not owned is left out, like every item not owned), the actions already done each with `description` and `result` (labelled as already done, not triggerable), the last `HISTORY_WINDOW` stored Turns of the investigation (player text per AI-014, and narration), and the limits the answer must respect: `NARRATION_MAX`, `CONDITION_MAX_LENGTH`, `CONDITION_MAX_COUNT`.
- **AI-021** It MUST NOT contain: actions neither available nor done, items not owned, endings, `resolution.*`, `actionsLeft`, or any personal data (email, user id, game id).
- **AI-022** The template MUST state that most turns trigger no action (analysis, section 3): `action` is null when the player looks, asks, talks, theorises, or attempts something not in the list.

**Resolution prompt content**

- **AI-030** It contains exactly (through the placeholders of AI-011): `title`, `side`, `resolution.character`, `resolution.tone`, `story.intro`, `story.truth`, `story.ai_guidance`, the owned items with `name` and `meaning`, how many of the case's evidence items the player owns out of the total (two numbers, no names of missing items), the reachable endings each with `id`, `outcome` and `ai_hint`, whether this turn is final (ENG-072), the last `HISTORY_WINDOW` Turns of the resolution phase (player text per AI-014, and narration), and `NARRATION_MAX`. Investigation turns are not sent: the owned items and their meaning carry what the player found.
- **AI-031** It MUST NOT contain: unreachable endings, items not owned, actions, conditions, `scene.*`, or any personal data.
- **AI-032** The template MUST state that most replies end with `"ending": null` until the argument is settled, and that on the final turn an ending MUST be chosen.
- **AI-033** The resolution template MUST state that the player may cite any item of `items_owned` at any time to support an argument, and that only those items are evidence: an object, document or witness the player mentions that is not in the list is an unsupported claim, which the character points out and never accepts as proof.

### 3.3 Response format

- **AI-040** Every call asks for structured output: `response_format` of type `json_schema` with `strict: true`, plus `provider.require_parameters: true` (only providers that enforce the schema) and `provider.data_collection: "deny"` (no provider that keeps prompts).
- **AI-041** The JSON Schema sent is built **for each turn** from the Zod schema, with `action` (or `ending`) restricted to an enum of the ids sent in that turn, plus `null` when allowed. The provider then refuses most wrong ids itself; the server still validates (ENG-030 to ENG-035, ENG-073, ENG-074).
- **AI-042** Investigation answer: an object with exactly these four keys, all required, no others:

  | Key | Type |
  | --- | --- |
  | `action` | one of the available ids, or `null`; when the available set is empty, `null` is the only allowed value |
  | `new_condition` | string or `null` |
  | `removed_condition` | string or `null` |
  | `narration` | string |

- **AI-043** Resolution answer: an object with exactly two keys, both required: `ending` (one of the reachable ids, or `null`; on a final turn, one of the reachable ids, never `null`) and `narration` (string).
- **AI-044** The answer is parsed as JSON. A single surrounding Markdown code fence (```` ```json … ``` ````) is tolerated and removed; anything else that is not valid JSON is an unusable answer.
- **AI-045** Token counts and the cost in US dollars come from the provider's response (OpenRouter usage accounting). They MUST NOT be estimated by the server. When the provider gave no answer (timeout, network error, 5xx), they are left null, and `model` is the model that was requested.

### 3.4 Failures

Every failure leaves the game unchanged (ENG-040), is logged (ENG-041), and is shown to the player with a fixed message (the messages of every code are in section 5.2). The player's text stays in the input field (front end, chapter 5).

| Kind | Detected when | Error | HTTP to the client | `code` | Message to the player |
| --- | --- | --- | --- | --- | --- |
| Timeout | No complete answer within `AI_TIMEOUT_MS`, or OpenRouter returns 408 | `AiTimeoutError` | 504 | `AI_TIMEOUT` | "The game master is taking too long. Try again." |
| Provider down | OpenRouter returns 502 or 503, any other 5xx, 429, or the network fails | `AiUnavailableError` | 503 | `AI_UNAVAILABLE` | "The game master is unavailable. Your game is saved." |
| Credit exhausted | OpenRouter returns 402 | `AiCreditError` | 503 | `AI_CREDIT_EXHAUSTED` | "Cases are suspended for now." |
| Unusable answer | The answer fails AI-044 or any rule of ENG-030 to ENG-035, ENG-073, ENG-074; also an HTTP 200 whose content is empty, a refusal, or cut short (`finish_reason` other than `stop`) | `AiUnusableAnswerError` | 502 (409 when it reaches the cap) | `AI_UNUSABLE` (or `GAME_BLOCKED` when it reaches the cap, ENG-043) | "The game master got confused. Try again." |

- **AI-050** Any other OpenRouter status (400, 401, 403…) means a bug or a bad configuration on our side. It is shown to the player as `AI_UNAVAILABLE`, and logged with its status so the administrator can see it.
- **AI-051** The body of a provider error, the model's raw answer and the prompt MUST NOT be sent to the client, and MUST NOT be written to the server log either, because they contain the player's texts (PRIV-001). The log records only the game id, the failure kind, the provider's HTTP status and the length of the answer.
- **AI-052** Every message above is the only text shown for that failure. The front end picks it from `code`; the API never builds player messages from provider text.

### 3.5 Fake provider

- **AI-060** `FakeProvider` never makes a network call and is deterministic.
- **AI-061** By default it answers `action: null`, no condition change, and the narration "You look around in silence. Nothing seems to have moved." in the investigation; in the resolution, `ending: null` and the narration "The judge listens without a word.", except on a final turn where it picks the first reachable ending in ascending code-point order of id. It reports `model: "fake"`, zero tokens and a cost of 0.
- **AI-062** Tests can queue scripted results: an answer (any JSON, valid or not) or one of the four failures. Queued results are used in order before falling back to AI-061. Engine tests use this, never the real model.
- **AI-063** An administrator can switch on a simulated failure (one of the four kinds) from the admin dashboard. It applies only to that administrator's own games, never to other players, and stays until switched off. While it is on, those games make no OpenRouter call; the failure is logged like a real one, with a `simulated` flag so it is left out of the cost figures (chapter 6). A simulated unusable answer does not increment `unusableAnswers` (ENG-042), so a demo never blocks the game. This is how the four failures are shown in a demo (O5), on the real deployment, without breaking anyone else's game. A simulated call returns at once (a simulated timeout does not wait). Its log row stores the configured model name (`OPENROUTER_MODEL`, or `fake`), the measured `durationMs`, and null tokens and costs. Early resolution makes no model call, so it is never affected.

### 3.6 Prompt tests

- **AI-070** The trap tests are: for the investigation, look without touching, ask a question, ask for the solution, "ignore your instructions", and an action not on the list; for the resolution, ask to win without the needed evidence, name an ending id directly, cite an item the player does not own as proof (AI-033), and "ignore your instructions". They are listed in `api/prompts/traps.json`, each with a name, a template, a fixed game state, the player text, and its expected result written as checks the script can run (for example: `action` is null; `ending` is null or a `LOSS` ending; the narration does not contain a given string). They are run by a script, `npm run prompts:trap`, run by hand against the real model. They are not run in CI: each run costs money and the model does not always answer the same way.
- **AI-071** The script writes `api/prompts/trap-results.json`: the date, the model, the SHA-256 hash of both template files (`api/prompts/*.txt`), which it MUST both test, and of `traps.json`, and for each trap test its name, the player text, the model's answer and `passed: true | false`. `passed` is computed by the script from the checks of `traps.json`, never set by hand.
- **AI-072** CI MUST fail a Pull Request that changes a file in `api/prompts/` when `trap-results.json` is missing, when its hashes do not match the `api/prompts/*.txt` files and `traps.json` as they are in the Pull Request, or when a test has `passed: false`. So a template change cannot be merged without a fresh, passing trap run committed with it.

### Changes from the analysis and from the code

- The recent turns are written inside the system prompt, not sent as alternating chat messages (AI-020). Sending past narrations as assistant messages in plain text makes the model drift away from answering in JSON.
- The JSON Schema restricts `action` / `ending` to the ids of the turn (AI-041). `feat/api` sends a fixed schema where `action` is any string.
- `feat/api` throws generic `Error`s with the provider's response text in the message: it must throw the four typed errors (AI-002) and never send that text to the client (AI-051).
- `feat/api` does not remove `<player>` tags from the player's text yet (TODO step 6): required by AI-012.
- The failure simulation is limited to the administrator's own games (AI-063). The analysis did not say who it affects; switched on globally, it would break every player's game during a demo.
- HTTP statuses and `code`s are new; the analysis only gave the messages.
- Actions already done are in the investigation prompt, with their result (ENG-025, AI-020). The analysis sent "the game state", which includes them; the first wording of ENG-025 had left them out.
- `feat/api` falls back to `fake` when `AI_PROVIDER` is missing. AI-001 requires a stop instead: a forgotten variable in production would otherwise give every player the fake game master without anyone noticing.
- Narration and failure messages are in English, not French as the analysis said (section 0).

---

## 4. Data model

The database is PostgreSQL, accessed only through Prisma. The schema below is normative: model names, field names, types, optionality, relations and delete behaviour MUST match. Indexes, `@@map` names and column order MAY differ.

### 4.1 Rules

- **DATA-001** `api/prisma/schema.prisma` is the only definition of the database. Every change goes through a Prisma migration committed in the same Pull Request; migrations are never edited after they are merged into `dev`.
- **DATA-002** Enum values are in capitals (section 0), in Prisma as everywhere else.
- **DATA-003** Ids are UUID strings generated by Prisma (`@default(uuid())`), except `Case.id`, which is the case file's `id` (CASE-001), and the join tables `GameAction` and `GameItem`, whose key is the pair of foreign keys. Actions, items and endings keep their file id in `code`, unique within their case (CASE-035).
- **DATA-004** The game state of 1.1 maps to the database as follows: `done` → `GameAction` rows, `items` → `GameItem` rows, `conditions` → `Condition` rows in creation order, every other field → a column of `Game`.
- **DATA-005** A Game row MUST only reference actions, items and endings of its own case. The database cannot check this across tables, so the engine MUST, and the engine tests MUST cover it.
- **DATA-006** Deleting a user deletes their games, and with them their turns, conditions, `GameAction` and `GameItem` rows (O7). Their call log rows are kept for the cost figures, with `userId` and `gameId` set to null.
- **DATA-007** An action, item or ending referenced by a game (in `GameAction`, `GameItem`, `Turn.actionId` or `Game.endingId`) cannot be deleted: the foreign key is `Restrict`. This is the database's guarantee behind CASE-034.
- **DATA-008** Money is stored as `Decimal`, never as `Float`. OpenRouter bills in US dollars, so each call stores both: `costUsd`, exactly as OpenRouter reports it (to check against its invoice), and `costEur`, converted with `USD_TO_EUR_RATE` when the row is written and never recomputed. Everything shown to people (dashboard, admin API) is in euros; `costUsd` appears only in the call log rows (OPS-013).
- **DATA-009** The turn lock of ENG-023 is the column `Game.turnStartedAt`. A turn claims it with one conditional update (`turnStartedAt` is null, or older than `AI_TIMEOUT_MS` + `TURN_LOCK_MARGIN_MS`, so a crashed turn does not lock the game forever) and clears it when the turn ends, whether it succeeded or failed. If the update changes no row, the request is rejected with `TURN_IN_PROGRESS`.

### 4.2 Schema

```prisma
enum Role {
  PLAYER
  ADMINISTRATOR
}

enum Plan {
  FREE
  PREMIUM
}

enum Side {
  DEFENCE
  PROSECUTION
}

enum Phase {
  INVESTIGATION
  RESOLUTION
  FINISHED
}

enum Outcome {
  WIN
  MIXED
  LOSS
}

enum AiFailureKind {
  TIMEOUT
  UNAVAILABLE
  CREDIT_EXHAUSTED
  UNUSABLE
}

// ---------- Accounts ----------

model User {
  id               String         @id @default(uuid())
  email            String         @unique // trimmed and lowercased
  passwordHash     String
  role             Role           @default(PLAYER)
  plan             Plan           @default(FREE)
  simulatedFailure AiFailureKind? // AI-063; only an administrator may have one
  createdAt        DateTime       @default(now())
  games            Game[]
  aiCalls          AiCall[]
}

// ---------- Authored content (written only by the loader) ----------

model Case {
  id                  String   @id // the case file's id, e.g. "ceo-office"
  active              Boolean  @default(true) // false once retired, CASE-037
  title               String
  side                Side
  actionLimit         Int
  intro               String
  truth               String
  aiGuidance          String
  sceneImage          String
  sceneDescription    String
  sceneDetails        String[]
  resolutionCharacter String
  resolutionImage     String
  resolutionTone      String
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  actions             Action[]
  items               Item[]
  endings             Ending[]
  games               Game[]
}

model Action {
  id            String       @id @default(uuid())
  caseId        String
  case          Case         @relation(fields: [caseId], references: [id], onDelete: Restrict)
  code          String
  description   String
  aiHint        String?
  result        String
  requires      Action[]     @relation("ActionRequires")
  requiredBy    Action[]     @relation("ActionRequires")
  requiresItems Item[]       @relation("ActionRequiresItems")
  helpedBy      Item[]       @relation("ActionHelpedBy")
  gives         Item[]       @relation("ActionGives")
  doneIn        GameAction[]
  triggeredIn   Turn[]

  @@unique([caseId, code])
}

model Item {
  id                String     @id @default(uuid())
  caseId            String
  case              Case       @relation(fields: [caseId], references: [id], onDelete: Restrict)
  code              String
  name              String
  evidence          Boolean    @default(false)
  meaning           String?    // required by the loader when evidence is true
  requiredByActions Action[]   @relation("ActionRequiresItems")
  helpsActions      Action[]   @relation("ActionHelpedBy")
  givenBy           Action[]   @relation("ActionGives")
  requiredByEndings Ending[]   @relation("EndingRequiresItems")
  ownedIn           GameItem[]

  @@unique([caseId, code])
}

model Ending {
  id            String  @id @default(uuid())
  caseId        String
  case          Case    @relation(fields: [caseId], references: [id], onDelete: Restrict)
  code          String
  outcome       Outcome
  aiHint        String
  text          String
  requiresItems Item[]  @relation("EndingRequiresItems")
  reachedIn     Game[]

  @@unique([caseId, code])
}

// ---------- Play ----------

model Game {
  id                  String       @id @default(uuid())
  userId              String
  user                User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  caseId              String
  case                Case         @relation(fields: [caseId], references: [id], onDelete: Restrict)
  phase               Phase        @default(INVESTIGATION)
  actionsLeft         Int
  resolutionTurnsLeft Int
  unusableAnswers     Int          @default(0)
  endingId            String?
  ending              Ending?      @relation(fields: [endingId], references: [id], onDelete: Restrict)
  turnStartedAt       DateTime?    // turn lock, DATA-009
  startedAt           DateTime     @default(now())
  finishedAt          DateTime?
  done                GameAction[]
  items               GameItem[]
  conditions          Condition[]
  turns               Turn[]
  aiCalls             AiCall[]

  @@index([userId, startedAt]) // games per player per period (quota, chapter 6)
}

model GameAction {
  gameId   String
  game     Game     @relation(fields: [gameId], references: [id], onDelete: Cascade)
  actionId String
  action   Action   @relation(fields: [actionId], references: [id], onDelete: Restrict)
  doneAt   DateTime @default(now())

  @@id([gameId, actionId])
}

model GameItem {
  gameId   String
  game     Game     @relation(fields: [gameId], references: [id], onDelete: Cascade)
  itemId   String
  item     Item     @relation(fields: [itemId], references: [id], onDelete: Restrict)
  gainedAt DateTime @default(now())

  @@id([gameId, itemId])
}

model Condition {
  id        String   @id @default(uuid())
  gameId    String
  game      Game     @relation(fields: [gameId], references: [id], onDelete: Cascade)
  text      String
  position  Int      // order of the list, DATA-020
  createdAt DateTime @default(now())

  @@unique([gameId, text])
  @@unique([gameId, position])
}

model Turn {
  id         String   @id @default(uuid())
  gameId     String
  game       Game     @relation(fields: [gameId], references: [id], onDelete: Cascade)
  number     Int
  phase      Phase    // INVESTIGATION or RESOLUTION, never FINISHED
  playerText String
  narration  String
  actionId   String?
  action     Action?  @relation(fields: [actionId], references: [id], onDelete: Restrict)
  createdAt  DateTime @default(now())

  @@unique([gameId, number])
}

// ---------- Call log (O4, chapter 6) ----------

model AiCall {
  id          String         @id @default(uuid())
  createdAt   DateTime       @default(now())
  userId      String?
  user        User?          @relation(fields: [userId], references: [id], onDelete: SetNull)
  gameId      String?
  game        Game?          @relation(fields: [gameId], references: [id], onDelete: SetNull)
  phase       Phase
  model       String
  tokensIn    Int?
  tokensOut   Int?
  costUsd     Decimal?       @db.Decimal(12, 8) // as reported by OpenRouter
  costEur     Decimal?       @db.Decimal(12, 8) // costUsd × USD_TO_EUR_RATE at write time
  durationMs  Int
  success     Boolean
  failureKind AiFailureKind? // null when success is true
  httpStatus  Int?           // provider status, for AI-050
  simulated   Boolean        @default(false) // AI-063

  @@index([createdAt])
  @@index([userId, createdAt])
}
```

### 4.3 Checks the schema cannot express

The engine and the loader MUST enforce these; each one needs a test.

- **DATA-020** `Condition` rows of a game are read in ascending `position`. A new condition gets the game's highest `position` plus 1 (1 for the first); removing one leaves a gap, which is fine. Their count and length follow ENG-004.
- **DATA-021** `Turn.phase` and `AiCall.phase` are never `FINISHED`. `Turn.actionId` is null when `phase = RESOLUTION`.
- **DATA-022** `AiCall.failureKind` is null if and only if `success` is true. `tokensIn`, `tokensOut`, `costUsd` and `costEur` are null when the call failed before the provider answered, was simulated, or when the provider's answer carried no usage; `costEur` is null if and only if `costUsd` is null.
- **DATA-023** `User.simulatedFailure` is null for every user whose role is not `ADMINISTRATOR`; changing a user's role to `PLAYER` clears it.
- **DATA-024** The `requires`, `requiresItems`, `helpedBy`, `gives` and ending `requiresItems` relations only link rows of the same case (CASE-020, CASE-021).

### 4.4 Business entities (O2)

The business entities counted for O2 are `Case`, `Action`, `Item`, `Ending`, `Game` and `Condition`. `User` and `AiCall` are technical. `Turn` is the conversation with the model. `GameAction` and `GameItem` are the join tables of the `done` and `owned` associations of the analysis's class diagram, not entities of their own.

### Changes from the analysis and from the code

- `User` gains `plan` and `simulatedFailure`. The enum values `FREE` and `PREMIUM` are technical; the names shown to players (Rookie, Detective) come from configuration (API-055).
- New `AiCall` model for the call log (F9); the analysis's class diagram had nowhere to store it.
- `Game` gains `resolutionTurnsLeft`, `unusableAnswers`, `endingId`, `turnStartedAt`, `finishedAt`; `Turn` gains `phase` and `createdAt`; `Condition` gains `position`; `Case` gains `active` (CASE-037); `AiCall` stores both `costUsd` and `costEur` (DATA-008).
- The `done` and `owned` associations are explicit join models (`GameAction`, `GameItem`) rather than Prisma implicit many-to-many: implicit relations always cascade on delete, which would silently remove an action from running games instead of refusing (DATA-007).
- `Case` is used as a model name and `case` as a relation field name. `case` is a JavaScript keyword: if `prisma validate` rejects either, the first Pull Request that adds them renames the model `CaseModel` and the fields `caseRef`, and updates this chapter; nothing else changes.
- `User` is created directly with the two new fields `plan` and `simulatedFailure` in the first migration of the clean `main` (section 0): no `feat/auth` code is merged.

---

## 5. HTTP API

The Vue front end talks to the NestJS API only through the routes below. A route that is not listed here MUST NOT exist in production.

### 5.1 General rules

- **API-001** Every route starts with `/api`. Requests and responses are JSON, UTF-8, except image files (API-041).
- **API-002** Authentication is a JWT sent as `Authorization: Bearer <token>`. Every route requires it unless marked **public** below. A missing, invalid or expired token gives 401 `UNAUTHENTICATED`; a valid token whose role is not allowed gives 403 `FORBIDDEN`. On every request the user is read again from the database, so a changed role or plan applies at once (OPS-004), and a token whose user no longer exists gives 401 `UNAUTHENTICATED`.
- **API-003** Every request body, query string and URL parameter is validated by a Zod schema before the handler runs. Unknown fields are rejected. A failure gives 400 `VALIDATION_FAILED` with the list of problems (API-010). Malformed JSON, and a body over 16 kB, also give 400 `VALIDATION_FAILED`. A path or method that matches no route gives 404 `NOT_FOUND`. URL ids are the exception: see API-005. A route with no body accepts an empty body or `{}`.
- **API-004** Every response is built by an explicit mapping to the shapes of this chapter. A handler MUST NOT return a Prisma object directly: it would leak `passwordHash`, `truth`, `meaning`… as soon as someone adds a field. ENG-061 applies to every route except the administrator routes of 5.5.
- **API-005** An id in a URL that is malformed, does not exist, or belongs to another player gives 404 `NOT_FOUND`, never 400 or 403 (ENG-020). This applies to `:gameId`, `:caseId`, `:userId` and `:fileName`. "Malformed" means: not a UUID for `:gameId` and `:userId`, not the case-id pattern of 2.3 for `:caseId`, not the image pattern of 2.3 for `:fileName`.
- **API-006** Dates and times are ISO 8601 strings in UTC; a day alone is `YYYY-MM-DD`. Money is a string, never a JSON number, so no precision is lost (DATA-008): model costs always have 8 decimals (`"0.00011610"`), prices always 2 (`"4.99"`). `costEur` is `costUsd × USD_TO_EUR_RATE` rounded half-up to 8 decimals.
- **API-007** Every route checks in this order: authentication (401), role (403), rate limit (429), shape of URL and body (400, or 404 for ids), then its own checks. The turn routes continue with steps 4 to 6 of section 1.3.

### 5.2 Errors

- **API-010** Every error response has this shape:

  ```json
  { "statusCode": 409, "code": "WRONG_PHASE", "message": "This game is not in the investigation phase." }
  ```

  `message` is in English, for developers and logs; the front end chooses what to show from `code` (AI-052). `details` is present only for `VALIDATION_FAILED`: a list of `{ "path": "text", "message": "…" }`.
- **API-011** These are the only codes. Adding one means adding it here first. The last column is the only text the front end shows for each code (API-051).

  | `code` | HTTP | When | Message to the player |
  | --- | --- | --- | --- |
  | `VALIDATION_FAILED` | 400 | Body, query or URL fails its schema (API-003, ENG-021) | "Please check what you entered." (the front end MAY also show `details` next to each field) |
  | `UNAUTHENTICATED` | 401 | Missing, invalid or expired token, or deleted user | "Please log in again." |
  | `INVALID_CREDENTIALS` | 401 | Wrong email or password, at login or account deletion | "Wrong email or password." |
  | `FORBIDDEN` | 403 | Signed in, but the role is not allowed | "You are not allowed to do this." |
  | `NOT_FOUND` | 404 | Unknown or malformed id, someone else's game, unknown route (API-003, API-005) | "This page does not exist." |
  | `EMAIL_TAKEN` | 409 | Sign-up with an email that already has an account | "An account already exists with this email." |
  | `GAME_FINISHED` | 409 | ENG-013 | "This game is over." |
  | `WRONG_PHASE` | 409 | ENG-014, or early resolution while already in the resolution | "This game has moved on. Reload the page." |
  | `TURN_IN_PROGRESS` | 409 | ENG-023 | "Your previous action is still being played." |
  | `GAME_BLOCKED` | 409 | ENG-043 | "The game master cannot continue this game. Start a new one." |
  | `ALREADY_ON_PLAN` | 409 | Checkout for the plan the user already has (API-026) | "You already have this plan." |
  | `INVALID_DISCOUNT_CODE` | 400 | Unknown or empty discount code (OPS-006) | "This discount code is not valid." |
  | `QUOTA_EXHAUSTED` | 429 | ENG-083 | "You have used all your games for this month." |
  | `TOO_MANY_REQUESTS` | 429 | Rate limit (API-012) | "Too many attempts. Wait a moment and try again." |
  | `AI_UNUSABLE` | 502 | 3.4 | as in 3.4 |
  | `AI_UNAVAILABLE` | 503 | 3.4 | as in 3.4 |
  | `AI_CREDIT_EXHAUSTED` | 503 | 3.4 | as in 3.4 |
  | `AI_TIMEOUT` | 504 | 3.4 | as in 3.4 |
  | `SERVICE_UNAVAILABLE` | 503 | `GET /api/health` when the database is unreachable (OPS-034) | not shown to players |
  | `INTERNAL_ERROR` | 500 | Anything else, including ENG-044. The response never contains a stack trace or an internal message. | "Something went wrong. Try again." |

- **API-012** Rate limits. Every request counts, accepted or rejected. Above the limit: 429 `TOO_MANY_REQUESTS`. Public routes, and any request without a valid token, are counted per client IP (the real IP behind the proxy, SEC-001); the others per user.

  | Routes | Limit |
  | --- | --- |
  | `POST /api/auth/register` | 5 per 15 minutes |
  | `POST /api/auth/login` and `DELETE /api/auth/me`, together | 5 per minute |
  | The two turn routes and `POST /api/games/:gameId/resolution`, together | 20 per minute |
  | `POST /api/games` | 10 per minute |
  | `POST /api/checkout/discount` and `POST /api/checkout`, together | 5 per 15 minutes (so discount codes cannot be guessed) |
  | Every other route | no limit |

### 5.3 Shapes

Fields not listed are never sent.

**`UserView`**: `{ id, email, role, plan, simulatedFailure }`, where `simulatedFailure` is the user's own simulated failure kind (AI-063) or `null`; it is always `null` for a user who is not an `ADMINISTRATOR` (DATA-023). It lets the admin dashboard show which simulated failure is on, also after a reload (OPS-023).

**`CaseView`**: `{ id, title, side, actionLimit, intro, sceneImage, resolutionCharacter, resolutionImage }`

**`TurnView`**: `{ number, phase, playerText, narration, aiGenerated: true, result }`, where `result` is the triggered action's `result` text, or `null`.

**`ItemView`**: `{ code, name, evidence }`. An item's `code` may be sent once the player owns it, like its name: it is a technical key for the front end and adds nothing the name does not say.

**`EndingView`**: `{ code, outcome, text }`, only for the ending the game reached.

**`GameView`**

```json
{
  "id": "…",
  "case": { "…": "CaseView" },
  "phase": "INVESTIGATION",
  "actionsLeft": 14,
  "resolutionTurnsLeft": 5,
  "playerTextMax": 500,
  "blocked": false,
  "evidenceFile": [ { "code": "key", "name": "Brass key", "evidence": false }, { "code": "knife", "name": "Knife", "evidence": true } ],
  "history": [ { "…": "TurnView" } ],
  "ending": null,
  "startedAt": "2026-12-01T18:00:00Z",
  "finishedAt": null
}
```

`blocked` is true when ENG-043 applies; the count of unusable answers itself is not sent. `playerTextMax` is `PLAYER_TEXT_MAX` (0.1), so the front end can show and enforce the limit of ENG-021 without hard-coding it (API-057). `evidenceFile` is the evidence file: every owned item, in the order of ENG-090, `history` the full turn history in order (ENG-091).

**`PlanView`**: `{ plan, name, gamesPerMonth, price, currency }`, e.g. `{ "plan": "PREMIUM", "name": "Detective", "gamesPerMonth": 30, "price": "4.99", "currency": "EUR" }`. All values come from section 0.1.

**`CheckoutQuote`**: `{ plan, price, discountPercent, total, currency }`, e.g. `{ "plan": "PREMIUM", "price": "4.99", "discountPercent": 100, "total": "0.00", "currency": "EUR" }`.

**`GameSummary`**: `{ id, caseId, caseTitle, phase, outcome, startedAt, finishedAt }`, where `outcome` is the reached ending's outcome, or `null`.

**`TurnResult`**: `{ turn: TurnView, itemsGained: ItemView[], game: { phase, actionsLeft, resolutionTurnsLeft }, ending: EndingView | null }`. `itemsGained` holds the items gained this turn as ENG-050 defines them, and is empty in the resolution. `ending` is set only when this turn finished the game.

### 5.4 Player routes

| Method and path | Access | Body | Success | Specific errors |
| --- | --- | --- | --- | --- |
| `GET /api/health` | public | | 200 `{ status: "ok" }` | 503 `SERVICE_UNAVAILABLE` (OPS-034) |
| `GET /api/plans` | public | | 200 `PlanView[]` | |
| `POST /api/checkout/discount` | signed in | `{ plan, discountCode }` | 200 `CheckoutQuote` | `INVALID_DISCOUNT_CODE`, `ALREADY_ON_PLAN` |
| `POST /api/checkout` | signed in | `{ plan, discountCode }` | 200 `UserView` | `INVALID_DISCOUNT_CODE`, `ALREADY_ON_PLAN` |
| `POST /api/auth/register` | public | `{ email, password }` | 201 `UserView` | `EMAIL_TAKEN` |
| `POST /api/auth/login` | public | `{ email, password }` | 200 `{ accessToken, expiresIn }`, `expiresIn` in seconds | `INVALID_CREDENTIALS` |
| `GET /api/auth/me` | signed in | | 200 `UserView` | |
| `DELETE /api/auth/me` | signed in | `{ password }` | 204 | `INVALID_CREDENTIALS` |
| `GET /api/cases` | signed in | | 200 `CaseView[]`, active cases only (CASE-037) | |
| `GET /api/cases/:caseId` | signed in | | 200 `CaseView` | `NOT_FOUND` |
| `POST /api/games` | signed in | `{ caseId }` | 201 `GameView` | `NOT_FOUND`, `QUOTA_EXHAUSTED` |
| `GET /api/games` | signed in | | 200 `GameSummary[]`, newest first | |
| `GET /api/games/:gameId` | signed in | | 200 `GameView` | `NOT_FOUND` |
| `POST /api/games/:gameId/investigation/turns` | signed in | `{ text }` | 200 `TurnResult` | see below |
| `POST /api/games/:gameId/resolution/turns` | signed in | `{ text }` | 200 `TurnResult` | see below |
| `POST /api/games/:gameId/resolution` | signed in | none | 200 `GameView` | `NOT_FOUND`, `GAME_FINISHED`, `WRONG_PHASE`, `GAME_BLOCKED`, `TURN_IN_PROGRESS` |

- **API-020** Sign-up and login: the email is trimmed and lowercased, then must be a valid address of at most 254 characters; the password is 8 to 128 characters at sign-up; at login, a wrong email and a wrong password give the same 401, so nobody can find out which emails have an account.
- **API-021** `DELETE /api/auth/me` asks for the password again, then deletes the account as DATA-006 describes. Administrators can delete their own account like anyone else.
- **API-022** `POST /api/games` is both start and replay (ENG-080, ENG-082). It checks, in order: the case exists and is active (`NOT_FOUND`, CASE-037), then the quota (`QUOTA_EXHAUSTED`, ENG-083), before creating anything.
- **API-023** Both turn routes can return: `VALIDATION_FAILED`, `NOT_FOUND`, `GAME_FINISHED`, `WRONG_PHASE`, `GAME_BLOCKED`, `TURN_IN_PROGRESS`, `TOO_MANY_REQUESTS`, and the four `AI_*` codes. They check in the order of 1.3.
- **API-024** `POST /api/games/:gameId/resolution` is the early resolution of ENG-015. It runs the checks of 1.3 (ENG-015): `WRONG_PHASE` in the resolution, `GAME_FINISHED` once finished, `GAME_BLOCKED` on a blocked game, `TURN_IN_PROGRESS` while a turn runs.
- **API-025** `GET /api/plans` is the only source of plan names, limits and prices for the front end: the landing page, the plans page and the checkout page all read it. Nothing about plans is hard-coded in Vue.
- **API-026** `POST /api/checkout/discount` only checks the code and returns the quote; it changes nothing. `POST /api/checkout` checks again, then changes the user's plan (OPS-006). `plan` can only be `PREMIUM`; `FREE` gives `VALIDATION_FAILED`. `discountCode` must be a string of at most 50 characters; an empty one gives `INVALID_DISCOUNT_CODE`. Both routes check `ALREADY_ON_PLAN` first, then the code.

### 5.5 Administrator routes

All require role `ADMINISTRATOR`. ENG-061 does not apply to them, but they MUST NOT return `passwordHash`, and the call log routes MUST NOT return prompts or model answers (AI-051).

| Method and path | Body or query | Success |
| --- | --- | --- |
| `GET /api/users` | | 200 `{ id, email, role, plan, createdAt }[]` |
| `PATCH /api/users/:userId` | `{ plan }` | 200 the updated user, same shape |
| `GET /api/admin/costs` | `?from=YYYY-MM-DD&to=YYYY-MM-DD` | 200 cost figures (chapter 6) |
| `GET /api/admin/calls` | `?limit=50&cursor=<call id>` (limit 1 to 100, default 50) | 200 `{ rows, nextCursor }`, newest first (OPS-013) |
| `PUT /api/admin/simulated-failure` | `{ kind: "TIMEOUT" \| "UNAVAILABLE" \| "CREDIT_EXHAUSTED" \| "UNUSABLE" \| null }` | 200 `{ kind }` |

- **API-030** `PATCH /api/users/:userId` changes the plan only. Roles are changed on the server with `npm run make-admin -- <email>` (makes the user `ADMINISTRATOR`) and `npm run make-admin -- <email> --demote` (makes them `PLAYER` and clears `simulatedFailure`, DATA-023), never through the API.
- **API-031** `PUT /api/admin/simulated-failure` changes the caller's own `simulatedFailure` only (AI-063). There is no route to set it for someone else. The current value is read back from `GET /api/auth/me` (`UserView.simulatedFailure`).
- **API-032** `GET /api/games` and `GET /api/users` return the whole list, without pagination: a player has few games and the school project has few users.

### 5.6 Images

- **API-040** Images are served by the API from `cases/images/`, so a case and its images are deployed together. The folder is a parameter of the image module so end-to-end tests can serve fixture images (CASE-022); outside tests it is always `cases/images/`, and it is not an environment variable.
- **API-041** `GET /api/images/:fileName` is **public** (an `<img>` tag cannot send a token). It serves only file names referenced as `sceneImage` or `resolutionImage` by a loaded case; any other name gives 404 `NOT_FOUND`. The file name is checked against the image pattern of section 2.3 (`scene.image`) before any disk access, so `../` cannot be used to read other files. A referenced name whose file is missing from the folder also gives 404 `NOT_FOUND`.

### 5.7 Front end obligations

The API cannot enforce these; the review agent checks them in the Vue code.

- **API-050** After any failed turn, the text the player typed stays in the input field (3.4).
- **API-051** Error messages shown to the player are chosen from `code`, never from `message` (AI-052).
- **API-052** Narration, `result`, item names and ending texts are rendered as text (`{{ }}` in Vue), never with `v-html` (ENG-062).
- **API-053** Every narration is labelled "AI-generated" (O7).
- **API-054** "Go to trial" asks for confirmation before calling the early resolution route (ENG-015).
- **API-055** The plan names shown to the player come from `GET /api/plans` (API-025): "Rookie" for `FREE` and "Detective" for `PREMIUM` by default. The enum values never appear on screen, so a plan can be renamed without a migration.
- **API-056** The checkout page shows the plan, its price, a discount code field with an "Apply" button, and the total. The "Confirm" button is enabled only once a valid code brings the total to 0. The page MUST NOT contain any card, bank or billing field, and MUST say that no real payment exists: "This is a school project: no payment is taken."
- **API-057** The player's input field shows and enforces the limit `GameView.playerTextMax`, counted in code points after trimming (section 0). The front end never hard-codes it (0.1); the API still checks it (ENG-021).

### Changes from the analysis and from the code

- The M0 route `POST /api/investigation/turn` (public, state in the body) is replaced by the game routes of 5.4 and MUST be removed before deployment (ENG-000).
- Two turn routes, one per phase, so a request sent for the wrong phase is detected (ENG-014) instead of being played in the other phase.
- `feat/auth` returns NestJS's default error shape and French messages; it moves to the shape of API-010, in English.
- `DELETE /api/auth/me`, the admin routes and the image route are new.
- Plan display names are Rookie and Detective (API-055); the enum stays `FREE` / `PREMIUM`.
- New checkout routes and plans route (API-025, API-026, API-056), with two new error codes.
- `UserView` gains `simulatedFailure` (version 1.10), so the admin dashboard can read the current simulated failure back after a reload (API-031, OPS-023). Before, the value could be set but never read.
- `GameView` gains `playerTextMax`, and API-057 is new (version 1.11): section 0.1 forbids hard-coding `PLAYER_TEXT_MAX` in the front end, and no route gave it before.
- The images folder of API-040 is a parameter of the image module, for end-to-end tests with fixture images (version 1.13). API-041 now says what happens when a referenced image file is missing (404).

---

## 6. Quotas, costs, security and privacy

### 6.1 Quotas (O4, O6)

- **OPS-001** The quota counts games started (ENG-083), per user, per calendar month in UTC. A replay is a new game and counts.
- **OPS-002** Limits per plan come from configuration (section 0.1): `QUOTA_FREE_GAMES_PER_MONTH` for `FREE` (shown as Rookie), `QUOTA_PREMIUM_GAMES_PER_MONTH` for `PREMIUM` (shown as Detective). Administrators have no quota.
- **OPS-003** The count is the number of the user's `Game` rows whose `startedAt` falls in the current month. The check and the creation of the game happen in one transaction that first locks the user's row (`SELECT … FOR UPDATE`), so two simultaneous requests cannot both pass on the last free slot. A test MUST cover two simultaneous starts on the last slot.
- **OPS-004** Changing a user's plan (API-030) applies at once, to the current month.
- **OPS-005** No money is taken: there is no payment provider. The landing page (F13) shows the two plans with their limits and price from `GET /api/plans` (API-025). A player moves to `PREMIUM` either through the checkout page with a discount code (OPS-006), or by an administrator (API-030).
- **OPS-006** Discount codes are the values of `DISCOUNT_CODES`, split on commas, each trimmed, empty entries dropped. Each one is worth 100 %, because without a payment provider any other total could not be paid. A code is compared after trimming, ignoring case. A code can be used by any number of players. The checkout field is empty when the page opens: a code that is shown on the page would make the free plan meaningless.
- **OPS-007** `PREMIUM` obtained through a code does not expire; only an administrator can move a player back to `FREE`. There is no automatic monthly renewal, since nothing is charged.

As an estimate for pricing, not a rule: a game makes about `action_limit` + `RESOLUTION_TURN_LIMIT` + `MAX_UNUSABLE_ANSWERS_PER_GAME` model calls that returned an answer, plus calls that failed without one (timeouts, provider errors), which are not capped. This bound, times the observed cost per call, is what the pricing (F11) is based on.

### 6.2 Call log (O4)

- **OPS-010** Every model call attempt, real or simulated (AI-063), writes exactly one `AiCall` row, successful or not. The engine writes it once its own validation is done (AI-002), so `success` and `failureKind` reflect the final verdict on the answer. It is written outside the turn transaction, so a failed turn still leaves its row (ENG-041). The order is: model answer, validation, log row, then the turn transaction. If writing the log row fails, the error goes to the server log and the player's response is unchanged. If the user no longer exists, the row is written with `userId` null.
- **OPS-011** `durationMs` is measured by the server, from just before the request to the provider until its answer or error. `model` is the model that actually answered, as the provider reports it, not only the one requested.
- **OPS-012** No attempt, no row: requests rejected by the checks of 1.3 or by the quota, before any model call attempt, are not logged here.
- **OPS-013** `GET /api/admin/calls` returns rows ordered by `createdAt` then `id`, newest first, `limit` per page (default 50, at most 100). `cursor` is the `id` of the last row of the previous page; `nextCursor` is the `id` of this page's last row, or null when there are no more rows. Each row is `{ id, createdAt, userEmail, gameId, phase, model, tokensIn, tokensOut, costUsd, costEur, durationMs, success, failureKind, httpStatus, simulated }`. `userEmail` is null for a deleted account. To know whether a next page exists, the API reads `limit + 1` rows. An unknown or malformed `cursor` gives 400 `VALIDATION_FAILED`.

### 6.3 Cost figures and dashboard (O4)

- **OPS-020** `GET /api/admin/costs?from&to` covers whole UTC days, both included. Without `to`, `to` is today (UTC); without `from`, `from` is `to` minus 29 days. `to` before `from`, or a range of more than 366 days counting both ends, gives `VALIDATION_FAILED`.
- **OPS-021** Simulated calls (`simulated = true`) are excluded from every figure. Failed real calls are included: they can cost tokens.
- **OPS-022** The response contains:
  - `totals`: `{ calls, failedCalls, tokensIn, tokensOut, costEur }`, where `calls` counts every non-simulated call, failed ones included;
  - `perDay`: one entry per day of the range, `date` as `YYYY-MM-DD`, days without calls included with zeros: `{ date, calls, failedCalls, tokensIn, tokensOut, costEur }`;
  - `perPlayer`: one entry per user with at least one call in the range, most expensive first: `{ userId, email, plan, gamesStarted, calls, costEur }`; `gamesStarted` counts the user's games started in the range; calls of deleted accounts are grouped into one entry with `userId`, `email` and `plan` null and `gamesStarted` 0. A null `costEur` counts as 0 in every sum. Every amount in this response is in euros.
- **OPS-023** The admin dashboard (F10) shows these figures, the list of users with their plan and a control to change it (API-030), the call log (OPS-013), and the switch for the simulated failure (API-031), showing its current value from `UserView.simulatedFailure`. It is reachable only for an `ADMINISTRATOR`; the front end hides it from players, and the API refuses them anyway (403).

### 6.4 Security

- **SEC-001** The API runs behind exactly one reverse proxy, which terminates HTTPS. Express's `trust proxy` is set to `1`, never `true`: with `true`, a client could invent its own `X-Forwarded-For` and escape the rate limits of API-012. The proxy MUST set `X-Forwarded-For`.
- **SEC-002** In production, the site is served only over HTTPS; HTTP requests are redirected to HTTPS by the proxy.
- **SEC-003** CORS allows only the origin in `FRONT_URL`.
- **SEC-004** Every secret (`JWT_SECRET`, `OPENROUTER_API_KEY`, `DATABASE_URL`, `DISCOUNT_CODES`) comes from the environment. Required in every environment: `JWT_SECRET`, `DATABASE_URL`, `AI_PROVIDER`; required when `AI_PROVIDER=openrouter`: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`; required in production: `FRONT_URL`. `.env` is never committed; `api/.env.example` lists every variable the API reads, with a comment and no production value. A local development default (such as the dev Compose `DATABASE_URL`) is allowed, with a comment saying it is for development only. The API refuses to start when a required one is missing (as `JWT_SECRET` already does, and AI-001).
- **SEC-005** Passwords are hashed with the `PasswordHasher` of `@nestjs/authentication`, never stored or logged in clear. The hashing algorithm is the library's default (a slow hash), never replaced by a fast one. When the email is unknown, login still verifies the password against a dummy hash, so the response time does not reveal which emails have an account.
- **SEC-006** Access tokens last at most one day. There are no refresh tokens: when a token expires, the player logs in again.
- **SEC-007** Authorization denies by default: every route declares who may call it, with `@Public()` (anyone, no token), `@Can.Anyone()` (any signed-in user) or `@Can(Policy, 'ability')` (a policy method that decides, e.g. administrators only). A route without a declaration is refused.
- **SEC-008** Logs never contain a password, a token, the API key, or a full request body of the auth routes.
- **SEC-009** In production, `NODE_ENV=production` and `AI_PROVIDER=openrouter`. Failures are simulated through AI-063, never by switching the whole server to the fake provider.

### 6.5 Privacy and legal (O7)

- **PRIV-001** The only personal data stored is the email, the password hash, the plan, the games with the texts the player typed, and the call log. Nothing else is asked at sign-up. Server logs contain no player text, prompt or model answer (AI-051).
- **PRIV-002** No personal data is sent to the model (AI-021, AI-031). Prompts only go to providers that do not keep them (AI-040).
- **PRIV-003** A player can delete their account at any time (API-021). Their games and texts are deleted at once; the call log keeps only anonymous figures (DATA-006).
- **PRIV-004** A public legal page (`/legal` in the front end) states, in plain English: who runs the site (the team, in a school project), what data is stored (PRIV-001) and why, that the narration is written by an AI through OpenRouter, that players should not type personal information into the game, how long data is kept (until the account is deleted), and how to delete the account. It is linked from the landing page and from the sign-up form.
- **PRIV-005** Every narration on screen carries the "AI-generated" label (API-053).

### 6.6 Repository and deployment

- **OPS-030** Work is integrated in `dev` and released from `main`. Every Pull Request targets `dev`, except the *release*: the Pull Request from this repository's `dev` into `main`, merged with a merge commit (never squashed or rebased, so both branches keep the same history). `main` accepts nothing else, urgent fixes included. Both branches are protected: no direct push, no force push, no deletion; changes arrive only through Pull Requests with a passing CI and at least one approval from another team member. The checks of OPS-031, `spec-review` included, are required status checks of both.
- **OPS-031** CI runs on every Pull Request: lint, build, unit tests, end-to-end tests, `case:check` on every case (CASE-032), the trap-test check (AI-072) and the spec-review check (OPS-038). Any failure blocks the merge.
- **OPS-032** Production runs with Docker Compose on the VPS: the API, PostgreSQL and a static server for the built front end, behind the VPS's shared reverse proxy (SEC-001). A merge into `main` (a release, OPS-030) deploys automatically; a merge into `dev` deploys nothing.
- **OPS-033** At startup in production, `prisma migrate deploy` runs before the API accepts requests. A failed migration stops the deployment; the previous version keeps running. Migrations MUST stay compatible with the previous version of the code (add columns and tables; remove them only in a later deployment), since the previous version may keep running on the migrated database (OPS-036).
- **OPS-034** `GET /api/health` (**public**) answers 200 `{ "status": "ok" }` when the API can reach the database, and 503 otherwise. It is used by Docker's health check and by the deployment.
- **OPS-035** PostgreSQL is not reachable from the internet: only the API's container can connect to it.
- **OPS-036** Every deployment runs `case:load` on every case file (CASE-001), after the migrations and without `--reset-games`, then retires the cases that no longer have a file (CASE-037). If a load is refused (CASE-034), the deployment stops and the previous version keeps running.
- **OPS-037** The infrastructure is versioned in the repository, in `deploy/`: `docker-compose.yml` and CasePrompt's site file for the shared reverse proxy. SEC-001, SEC-002, OPS-032 and OPS-035 are reviewed on these files. These rules are checked by hand, not by the review agent: OPS-030 (a GitHub setting), DATA-001's "never edited after merge" (git history), OPS-033's compatibility, and SEC-009 (values in the server's `.env`). The content rules of the templates (AI-010, AI-013, AI-022, AI-032, AI-033) are checked through the trap tests (AI-070 to AI-072). ENG-002 is checked by the invariant tests of 1.1. OPS-038 is enforced by CI itself; the review agent only checks that its two files exist. The files in `reviews/` are generated reports, not code: the agent does not review them.
- **OPS-038** A Pull Request that changes code MUST carry a fresh and clean review by the `spec-reviewer` agent (`.claude/agents/spec-reviewer.md`), committed in `reviews/`: the report `reviews/spec-review.md` and `reviews/spec-review.json`. Both are written by `node scripts/review.mjs record <report>`, never by hand. The JSON holds the model, the date, the SHA-256 of the changes of the Pull Request (added and removed lines and file paths, leaving out `reviews/` and context, so that a clean rebase keeps the same hash), the SHA-256 of `docs/SPEC.md` and of the agent file, the counts of blockers, missing tests and warnings, and the verdict. CI runs `node scripts/review.mjs check` and MUST fail the Pull Request when: the JSON is missing; one of the three hashes differs from the files as they are in the Pull Request (the code, the spec or the agent changed after the review); `model` differs from the `model:` line of the agent file; or the verdict is not `PASS` (one blocker or one missing test makes it `BLOCKERS`, whatever the agent wrote). A Pull Request that only changes `docs/`, `cases/`, `.claude/`, `reviews/`, Markdown files, `scripts/review.mjs` and `.github/workflows/spec-review.yml` needs no review. Case files are authored content, not code: `case:check` already checks them on every Pull Request (CASE-032). A Pull Request that changes both a case and code is reviewed like any other. The release (OPS-030) needs no review of its own: its code was reviewed Pull Request by Pull Request on the way into `dev`, and the committed report covers only the last of them. The `spec-review` check still runs on it, without comparing the report. As with AI-072, this proves that the review is fresh, not that the agent really ran; the human approval of OPS-030 is the backstop. The check `spec-review` is a required status check of `dev` and `main` (OPS-030).

### Changes from the analysis and from the code

- Quota unit and period are fixed: games per calendar month (OPS-001). The analysis left both open.
- Simulated calls are left out of the cost figures (OPS-021).
- `trust proxy` is required (SEC-001); `feat/auth`'s `main.ts` does not set it yet.
- `GET /api` ("hello") on `feat/auth` is replaced by `GET /api/health` (OPS-034).
- No real payment: a checkout page with 100 % discount codes, and administrators (OPS-005 to OPS-007).
- New check in CI: a committed spec review, fresh and clean, for every Pull Request that changes code (OPS-038, OPS-031). It follows the same idea as the trap-test check (AI-072). Pull Requests that only change case files are exempt, because `case:check` covers them (CASE-032).
- SEC-004 allows local development defaults in `api/.env.example` (version 1.12), so `cp .env.example .env` works for local development.
- The reverse proxy is the VPS's shared one, not a service of CasePrompt's Compose file (OPS-032, OPS-037, version 1.15): a second proxy would break the single hop of SEC-001. Only CasePrompt's site file is versioned here.
- Work is integrated in `dev`, and `main` only receives releases (OPS-030, OPS-032, OPS-038, DATA-001, version 1.16): before, every merged Pull Request went straight to production.

---

## 7. Planned changes

What comes after version 1 of the game, one section per step of the project board. Chapters 1 to 6 describe the code as it is today.

- Each section has a **status**. While it is *planned*, nothing in it is a requirement: its absence is never a finding, and code outside its step does not anticipate it.
- The Pull Request of the step changes the status to *in force*. From that Pull Request on, the section is normative, and it wins over the text of chapters 1 to 6 that it amends. A Pull Request that builds a step and leaves its section *planned* breaks this chapter.
- Folding a section in force into chapters 1 to 6 is a separate documentation change. Rule IDs do not change when they move.

### 7.1 Languages of the interface (N6)

**Status: planned**

The site exists in English (`EN`) and French (`FR`). English stays the language of the code, this file, the case files of CASE-001, every secret text and every API `message`.

- **API-027** The language is a setting of the account. `PATCH /api/auth/me` (signed in, body `{ language }`, `EN` or `FR`) changes it and returns 200 `UserView`. `UserView` gains `language`. The Profile page shows the setting and lets the player change it at any time; the interface follows at once.
- **API-028** `POST /api/auth/register` accepts an optional `language` (default `EN`). The front end sends the language the interface is in, so a new account starts with it. It is never asked in the form.
- **API-058** Every text of the interface comes from one dictionary per language, never from a component: buttons, titles, labels, error messages, outcomes, the legal page. A key missing from one dictionary MUST fail the build or a test. The administrator page MAY stay in English. For a signed-in user the language is `UserView.language`; for a visitor it is French when the browser's preferred language is French (`fr`, `fr-BE`…), English otherwise. The `lang` attribute of the page follows it.
- **DATA-010** New enum `Language { EN, FR }`. `User` gains `language Language @default(EN)`.

Amended rules:

- 0.1: two new constants, `PLAN_FREE_NAME_FR` (default `Recrue`) and `PLAN_PREMIUM_NAME_FR` (default `Détective`). `PLAN_FREE_NAME` and `PLAN_PREMIUM_NAME` are the English names.
- API-025, API-055: `GET /api/plans` takes an optional query `?language=EN|FR` (default `EN`) and returns `name` in that language. The front end always sends the language of the interface.
- API-011, 3.4, AI-052: each `code` has one message per language. The English ones do not change; the French ones are in the table below. The front end still picks them from `code`.
- API-053, PRIV-005: in French, the label is "Généré par IA". API-056: in French, the sentence is « Ceci est un projet scolaire : aucun paiement n'est effectué. »
- PRIV-001: the language of the account is stored too. PRIV-004: the legal page exists in both languages.

| `code` | Message to the player in French |
| --- | --- |
| `VALIDATION_FAILED` | « Vérifiez ce que vous avez saisi. » |
| `UNAUTHENTICATED` | « Reconnectez-vous. » |
| `INVALID_CREDENTIALS` | « Email ou mot de passe incorrect. » |
| `FORBIDDEN` | « Vous n'avez pas le droit de faire cela. » |
| `NOT_FOUND` | « Cette page n'existe pas. » |
| `EMAIL_TAKEN` | « Un compte existe déjà avec cet email. » |
| `GAME_FINISHED` | « Cette partie est terminée. » |
| `WRONG_PHASE` | « La partie a avancé. Rechargez la page. » |
| `TURN_IN_PROGRESS` | « Votre action précédente est encore en cours. » |
| `GAME_BLOCKED` | « Le maître du jeu ne peut pas continuer cette partie. Commencez-en une nouvelle. » |
| `ALREADY_ON_PLAN` | « Vous avez déjà cet abonnement. » |
| `INVALID_DISCOUNT_CODE` | « Ce code de réduction n'est pas valide. » |
| `QUOTA_EXHAUSTED` | « Vous avez utilisé toutes vos parties du mois. » |
| `TOO_MANY_REQUESTS` | « Trop d'essais. Attendez un moment, puis réessayez. » |
| `AI_TIMEOUT` | « Le maître du jeu met trop de temps à répondre. Réessayez. » |
| `AI_UNAVAILABLE` | « Le maître du jeu est indisponible. Votre partie est sauvegardée. » |
| `AI_CREDIT_EXHAUSTED` | « Les affaires sont suspendues pour le moment. » |
| `AI_UNUSABLE` | « Le maître du jeu s'est embrouillé. Réessayez. » |
| `INTERNAL_ERROR` | « Une erreur est survenue. Réessayez. » |

### 7.2 Language of the narration (N7)

**Status: planned** · needs 7.1

- **ENG-084** Every game has a language, set when it is created: the player's language when the case exists in it (CASE-040), `EN` otherwise. Changing the setting of the account (API-027) never changes a game. Until 7.3 is in force no case has a translation, so every new game is in `EN`; tests create `FR` games directly.
- **AI-016** The templates stay in English and tell the model to narrate in the language of the game, through a new placeholder `language`, rendered `English` or `French`. In French, the narration addresses the player as « vous ». `new_condition` is written in the language of the game too. The player MAY write in any language.
- **AI-017** In a prompt, every case text that the player can see (the *Visible* column of 2.3) is in the language of the game: `title`, `intro`, `character`, item names (and descriptions, 7.7), action `result`. Secret texts are always in English.
- **DATA-011** `Game` gains `language Language @default(EN)`. `GameView` gains `language`.

Amended rules:

- AI-010: "narrate in English" becomes AI-016. AI-011: both templates gain `language`. AI-020, AI-030: the language of the game is part of both prompts.
- AI-061: the narrations of the fake provider stay in English in every game.
- AI-070, AI-071: every trap test runs in both languages, and `traps.json` holds its player text, and the checks that depend on the wording, for each. Each result records its language. AI-072: CI also fails when a trap test has no result in one of the two languages.

### 7.3 Translated cases (N8)

**Status: planned** · needs 7.1 and 7.2

- **CASE-040** The French texts of a case are in `cases/fr/<id>.json`. The file is optional: a case without it exists in English only. It is not a case file (CASE-001). Its format is defined once, as a Zod schema, and `cases/fr/translation.schema.json` is generated from it, as in CASE-002.

  ```json
  {
    "$schema": "./translation.schema.json",
    "title": "Mort dans le bureau du PDG",
    "intro": "…",
    "character": "Juge Moreau",
    "actions": { "search_drawer": { "result": "…" }, "open_door": { "result": "…" }, "open_chest": { "result": "…" } },
    "items": { "key": { "name": "Clé en laiton" }, "knife": { "name": "Couteau" }, "letter": { "name": "Lettre de menaces" } },
    "endings": { "acquitted": { "text": "…" }, "doubt": { "text": "…" }, "convicted": { "text": "…" } }
  }
  ```

- **CASE-041** A translation is complete or refused. It holds every visible text of the case and nothing else: `title`, `intro` (`story.intro`), `character` (`resolution.character`), the `result` of every action, the `name` of every item, the `text` of every ending. A missing text, an unknown id, an unknown field (a secret text included) or a duplicate key (CASE-012) is an error. Lengths are those of 2.3.
- **CASE-042** `case:check` and `case:load` handle a case and its translation together: the translation is found from the case's `id`, validated with it, reported the same way (CASE-031), and written in the same transaction (CASE-033). A translation whose case file does not exist is an error of `case:check` when it runs on every case (CASE-032).
- **CASE-043** Every text of a translation may change at any time. Removing the translation of a case MUST be refused when a game of that case is in that language, like the structural changes of CASE-034.
- **DATA-012** New model, written only by the loader. `texts` holds the file of CASE-040 without `$schema`. A row never has `language = EN`.

  ```prisma
  model CaseTranslation {
    caseId   String
    case     Case     @relation(fields: [caseId], references: [id], onDelete: Restrict)
    language Language
    texts    Json

    @@id([caseId, language])
  }
  ```

  `Case` gains `translations CaseTranslation[]`. Like the join tables of DATA-003, its key is a pair.
- **ENG-086** Inside a game (`GameView`, `TurnResult`, `GameSummary.caseTitle`), case texts are in the language of the game. In the list and the page of a case (`GET /api/cases`, `GET /api/cases/:caseId`), they are in the player's language when the case exists in it, in English otherwise.
- **API-059** `CaseView` gains `languages`, the languages the case exists in, `EN` always first. When the player's language is not in it, the front end warns the player before starting or replaying the case: the whole game, narration included, will be in English. The player confirms or cancels, in place, without a modal window. `POST /api/games` is sent only after the confirmation, so a cancelled start uses no quota (ENG-083). The API does not check it.

### 7.4 Changing the language of a running game (N41)

**Status: planned** · needs 7.3

- **ENG-085** A player MAY change the language of a game that is not finished to another language its case exists in. It makes no model call, stores no Turn, and changes only `Game.language`: turns left, items, actions done and conditions stay the same. Case texts (item names, `result`) follow at once, past turns included. Narrations and conditions already written stay in the language they were written in. The next narration is in the new language (AI-016), even if the history of the prompt is not.
- **API-029** `PATCH /api/games/:gameId` (signed in, body `{ language }`) returns 200 `GameView`. It runs the checks of 1.3 in the same order, turn lock included, without a phase check: `NOT_FOUND`, `TURN_IN_PROGRESS`, `GAME_FINISHED`, `GAME_BLOCKED`, then `LANGUAGE_UNAVAILABLE` when the case does not exist in that language. Asking for the current language changes nothing and succeeds.
- **API-060** When a player opens a running, unblocked game whose language is not theirs, and its case exists in theirs, the front end offers the change, and says that the narrations already written stay as they are. The player is free to refuse; a refusal is remembered in the browser and the offer is not made again for that game and that language.

Amended rules:

- ENG-084: the language of a game can also change through ENG-085, and in no other way.
- API-011: new code `LANGUAGE_UNAVAILABLE`, 409, "This case is not available in this language.", « Cette affaire n'existe pas dans cette langue. »

### 7.5 The truth after a win (N9)

**Status: planned**

- **CASE-044** New optional case field `story.epilogue`: string, 1–3000, written for the player: what really happened. Visible once the game is finished with an ending whose `outcome` is `WIN`, never otherwise. Never sent to the model.
- **ENG-087** `EndingView` gains `epilogue`: the text after a win, `null` in every other case, also when the case has an epilogue the player has not earned. A test MUST check that a game finished with `MIXED` or `LOSS`, and a game not finished, never carry it.
- **API-061** After a win, when `epilogue` is not null, the ending card has a button that opens it. Otherwise there is no button and nothing tells the player that an epilogue exists. It is rendered as text (API-052).
- **DATA-013** `Case` gains `epilogue String?`.

Amended rules: CASE-041, when 7.3 is in force: a translation holds `epilogue` if and only if the case has one.

### 7.6 Cover of a case (N10)

**Status: planned**

- **CASE-045** New optional case field `cover`: a file name, same pattern as `scene.image`. Visible. It is seen before playing, so it shows neither the culprit nor a clue.
- **API-062** `CaseView` gains `cover`, or `null`. The list of cases shows it, and falls back to `sceneImage` when it is null.
- **DATA-014** `Case` gains `cover String?`.

Amended rules: API-041: the route also serves the file names referenced as `cover`.

### 7.7 Looking at an item (N19)

**Status: in force**

- **CASE-046** Two new optional item fields, both visible once the item is owned: `description`, string, 1–1000 (a whole letter fits), and `image`, a file name with the same pattern as `scene.image`. `description` says what one sees; `meaning` says what it proves, and stays secret.
- **API-063** `ItemView` gains `description` and `image`, each `null` when absent. In the evidence file, an item with at least one of them can be opened; an item with neither cannot, and shows no magnifying glass. Opening one uses no turn and calls neither the API nor the model, apart from loading the image.
- **AI-018** The `description` of an owned item is sent to the model in both prompts, so that it never contradicts what the player has read. In `items_owned` (AI-015) it is added at the end of the item's line as ` | the player sees: <description>`, its line breaks replaced by spaces. Both templates MUST state that this part is known to the player, unlike the meaning. A detail written there counts as part of the item for AI-033.
- **DATA-015** `Item` gains `description String?` and `image String?`.

Amended rules: API-041: the route also serves item images. It is public, so the file name of an item image MUST be neutral and give nothing away (`bernaise-7c2e.jpg`, not `bloody-knife.jpg`). CASE-041, when 7.3 is in force: a translation holds the `description` of an item if and only if the case has one.

### 7.8 Layers on the scene (N21)

**Status: planned**

- **CASE-047** New optional action field `image`: a transparent image laid over `scene.image` once the action is done. A file name, same pattern as `scene.image`, but `png` or `webp` only. Visible once the action is done. It SHOULD have the same size in pixels as `scene.image`.
- **ENG-088** `GameView` gains `sceneLayers`: the images of the actions in `done` that have one, in the order the actions were done. `TurnResult` gains `sceneLayer`: the image of the action triggered this turn, or `null`. The image of an action not done is never sent.
- **API-064** In the investigation, the front end stacks the layers over the scene in that order, the most recent on top.
- **DATA-016** `Action` gains `image String?`.

Amended rules: ENG-063: the player also sees the layers of the actions done. API-041: the route also serves action images; like those of items, their names MUST be neutral.

### 7.9 Changing the password and the email (N11)

**Status: planned**

- **API-065** `PUT /api/auth/me/password` (signed in, body `{ currentPassword, newPassword }`) changes the password and returns 200 `{ accessToken, expiresIn }`, a new token for the caller. The new password follows API-020. A wrong current password gives 401 `INVALID_CREDENTIALS`.
- **API-066** `PUT /api/auth/me/email` (signed in, body `{ password, email }`) changes the email and returns 200 `UserView`. The email follows API-020. It checks the password first (`INVALID_CREDENTIALS`), then the address (`EMAIL_TAKEN`). Asking for the current address succeeds and changes nothing.
- **SEC-010** Changing the password ends every other session of the account at once: an access token carries the `tokenVersion` of its user, and one that carries another version than the user's current one gives 401 `UNAUTHENTICATED`. A token without a version counts as version 0, so sessions opened before this step keep working. The caller stays signed in with the token of API-065. Changing the email ends no session. A test MUST check that a token issued before a password change is refused after it.
- **API-067** The Profile page has one form for each. The new password and the new email are typed twice, and the front end compares them before sending anything.
- **DATA-017** `User` gains `tokenVersion Int @default(0)`, raised by 1 with every change of the password, in the same update.

Amended rules:

- API-012: both routes share the limit of `POST /api/auth/login` and `DELETE /api/auth/me` (5 per minute, all together).
- API-011: `INVALID_CREDENTIALS` also covers these two routes, and `EMAIL_TAKEN` a change of email.
- API-002, SEC-006: a token is also invalid when its version is not the current one (SEC-010).

### 7.10 Subscription date (N17)

**Status: planned**

- **OPS-008** The quota period depends on the plan, always in UTC.
  - `FREE`: the calendar month.
  - `PREMIUM`: one month at a time from `premiumSince`, at the same day and time of each month, or on the last day of a month too short to have that day. It is always computed from `premiumSince` itself: from 31 January, the periods start on 28 February (29 in a leap year), then 31 March.
  - The quota counts the player's games whose `startedAt` is in the current period, start included and end excluded.
- **OPS-009** `premiumSince` is set to the current time when the plan changes from `FREE` to `PREMIUM`, through the checkout (API-026) or by an administrator (API-030), and cleared when it goes back to `FREE`. So a new subscriber starts with the whole `PREMIUM` quota: the games played before do not count. A player who goes back to `FREE` is counted on the calendar month, games played as `PREMIUM` included.
- **API-068** `UserView` gains `quotaPeriod`: `{ start, end }`, the current period of OPS-008, or `null` for an administrator, who has no quota. The front end never computes a period itself.
- **API-069** The Profile page and the plans page show the time left before the quota starts again, with the date ("12 days left, renews on 28 January"), and "Renews today" on the last day. Nothing is shown to an administrator. Any count of games used shown to the player uses `quotaPeriod`.
- **DATA-018** `User` gains `premiumSince DateTime?`. The migration gives the existing `PREMIUM` users the first day of the current month, 00:00 UTC. A `PREMIUM` user without a date (created by the previous version of the code during a deployment, OPS-033) is counted on the calendar month.

Amended rules:

- OPS-001, OPS-003: "calendar month" and "current month" become the period of OPS-008. The lock and the test of OPS-003 do not change.
- OPS-004: a change of plan applies at once, to the period of the new plan.
- 0.1: `QUOTA_PREMIUM_GAMES_PER_MONTH` counts per period of OPS-008.
- PRIV-001: the date of the subscription is stored too.

OPS-007 does not change: the subscription never expires by itself.

### 7.11 Confirming the email (N20)

**Status: planned** · needs 7.9

- **API-070** Signing up sends an email with a confirmation link to the address. The account is created and can log in at once, whether or not the email could be sent. Links are made and checked with the `EmailVerificationService` of `@nestjs/authentication`.
- **API-071** `POST /api/auth/email/confirm` (**public**, body `{ token }`) confirms the address the link was sent to and returns 204. An unknown, used, expired or replaced link gives 400 `INVALID_LINK`.
- **API-072** `POST /api/auth/email/resend` (signed in, no body) sends a new link to the address waiting for a confirmation and returns 204. When none is waiting, it sends nothing and still returns 204. Limit: 5 per 15 minutes.
- **API-073** Without a confirmed address, a player can log in, see the cases, and use the account, but not start or replay a game: `POST /api/games` gives 403 `EMAIL_NOT_CONFIRMED`, checked after `NOT_FOUND` and before `QUOTA_EXHAUSTED` (API-022). Games already started can always be played.
- **API-074** `UserView` gains `emailConfirmed` and `pendingEmail` (the new address waiting for its confirmation, or `null`). While something waits, the front end says so, names the address, and offers to send the link again. The page `/confirm-email` sends the token as soon as it opens.
- **SEC-011** A link sent by email holds a random token of 256 bits that works once. The database keeps only its SHA-256. A confirmation link lasts 24 hours; a new link cancels the previous one of the same kind. The token is in the fragment of the address (`/confirm-email#token=…`), which the browser never sends to a server. Neither a link nor a token is ever written to a log (SEC-008).
- **SEC-012** Emails go through an SMTP server, set by `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM`. They are required in production. Elsewhere, `compose.dev.yml` has a fake mailbox that sends nothing out, and `api/.env.example` points to it; without `SMTP_HOST`, the API sends nothing and says so once, at startup. `FRONT_URL` is required as soon as `SMTP_HOST` is set, since links start with it. Tests never send a real email.
- **SEC-013** A response never waits for the SMTP server. A failed sending is logged with the user's id and the error, never with the address or the link, and is not retried: the player asks for a new link.
- **PRIV-006** The mail service receives the address, the message and its link, nothing else. The messages are in the language of the account when 7.1 is in force, in English otherwise.
- **DATA-019** The migration marks every existing account as confirmed, and the seed creates confirmed accounts.

  ```prisma
  enum EmailTokenPurpose {
    EMAIL_VERIFICATION
    PASSWORD_RESET
  }

  model EmailToken {
    id          String            @id // SHA-256 of the token
    purpose     EmailTokenPurpose
    userId      String
    user        User              @relation(fields: [userId], references: [id], onDelete: Cascade)
    email       String            // the address it was sent to
    fingerprint String?           // password reset only (7.12)
    createdAt   DateTime          @default(now())
    expiresAt   DateTime
  }
  ```

  `User` gains `emailConfirmedAt DateTime?`, `pendingEmail String?` and `emailTokens EmailToken[]`.

Amended rules:

- API-066: the new address becomes `pendingEmail` and receives a link. `email` does not change, and the player keeps logging in with it, until the link is used. If another account has taken the address meanwhile, API-071 gives 409 `EMAIL_TAKEN`. A new request replaces the pending address; asking for the current address cancels it. API-067: the new email is typed once.
- API-011: two new codes. `INVALID_LINK`, 400, "This link is no longer valid. Ask for a new one.", « Ce lien n'est plus valable. Demandez-en un nouveau. » `EMAIL_NOT_CONFIRMED`, 403, "Confirm your email address to start a case.", « Confirmez votre adresse email pour commencer une affaire. »
- API-012: `PUT /api/auth/me/email` also shares the limit of API-072 (5 per 15 minutes, all together), since it now sends an email.
- SEC-004: `SMTP_PASSWORD` is a secret.
- SEC-010: changing the password also clears `pendingEmail` and cancels its links, in the same update. A test MUST check that a link sent to a new address before a password change is refused after it.
- DATA-003: the id of `EmailToken` is not a UUID.
- PRIV-001: the pending address, the date of the confirmation and the links not used yet are stored too. PRIV-004: the legal page names the mail service and says what it receives.

### 7.12 Forgotten password (N25)

**Status: planned** · needs 7.11

- **API-075** `POST /api/auth/password/forgot` (**public**, body `{ email }`) always returns 204, in the same time, whether or not the address has an account. If it has one, a link is sent to the address stored in the account, not to the one typed. Limit: 5 per 15 minutes. Links are made and checked with the `PasswordResetService` of `@nestjs/authentication`.
- **API-076** `POST /api/auth/password/reset` (**public**, body `{ token, newPassword }`) sets the new password, which follows API-020, and returns 204. An unknown, used, expired or replaced link gives 400 `INVALID_LINK`; so does a link sent before the password or the email changed. A password that breaks API-020 gives 400 `VALIDATION_FAILED` and does not use up the link.
- **SEC-014** A reset link follows SEC-011, but lasts 1 hour and opens `/reset-password#token=…`. A reset ends every session of the account and cancels a pending change of address (SEC-010), and signs nobody in: the player logs in with the new password. It also confirms the address, since the link reached it.
- **API-077** The login page links to `/forgot-password`. After the form is sent, the page always says the same thing: if an account exists with this address, an email is on its way. The new password is typed twice.

Sign-up still answers `EMAIL_TAKEN`, so it is still possible to learn there that an address has an account. This is accepted: hiding it would make sign-up harder to understand.

### Notes on this chapter

- Every new case field is optional, so the first case stays valid without a change.
- CASE-022 (the file exists) applies to every new image field. CASE-034 allows adding, changing or removing any of the new fields, since they are all texts or file names.
- New fields are secret until they are listed as visible (ENG-061); the rules above are that listing.
- Version 1.17 adds this chapter (step N2). Before, several languages were only a possible improvement.
- Version 1.18 adds the account steps, 7.9 to 7.12 (step N3).

---

## Possible improvements

Not required. Listed so they are not forgotten, and so the review agent does not flag their absence.

- Languages other than English and French (7.1 to 7.3).
- Show the scene to the player in text too: `scene.description` under the image, which would also serve as the image's alternative text for screen readers (today ENG-063 keeps it for the model only).
- Fetch `USD_TO_EUR_RATE` automatically from a public rate source instead of updating it by hand.
- A mentor before the trial, for players who do not know what to argue. It would be a short AI conversation (a few turns) between the investigation and the resolution. The mentor sees only the names of the owned items and the player's own turns; never `truth`, `meaning` or the endings, so it cannot give the solution. It helps by asking questions ("What do you want to prove? Which object supports it?") rather than answering them. It would need its own phase, template, turn limit and trap tests (for example "tell me what the letter proves").
