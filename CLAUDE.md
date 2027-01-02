# CasePrompt

A browser investigation game: the player investigates a case, then argues it at trial,
with an AI game master (via OpenRouter) narrating every turn. School project.

## Where things live

- `api/`: NestJS API (PostgreSQL through Prisma).
- `frontend/`: Vue 3 + Vite front end.
- `cases/`: authored case files, one `cases/<id>.json` per case (CASE-001).
- `deploy/`: production Compose file, Caddy site file and server setup (`deploy/README.md`).
- `docs/SPEC.md`: the specification. It is **normative**: code is reviewed against it, rule by rule.
- `docs/DESIGN.md`: the visual identity of the front end (palette, typography, components,
  screen guidance). If it disagrees with the spec or the code, they win.

## The spec wins

- Read the rules that apply before writing code, and cite their IDs (`ENG-024`) in code
  comments, tests, commit messages, PRs and review comments.
- Never work around a rule, even if it looks wrong or inconvenient. If a rule blocks you,
  is ambiguous, or conflicts with the task, stop and ask; propose a spec change instead.
- Items under "Possible improvements" are not requirements. Neither are the sections of chapter 7
  whose status is *planned*: do not build them outside their own step. The PR of a step changes
  the status of its section to *in force*.

## Conventions (from the spec)

- Everything in English: code, comments, tests, commit messages, UI, errors, case texts.
- Enum values in capitals everywhere: `INVESTIGATION`, `DEFENCE`, `WIN` (DATA-002).
- Lengths are Unicode code points, after trimming: `[...text].length`, never `text.length`
  or Zod's default `.min()` / `.max()` (section 0). Passwords are never trimmed.
- Configuration values (section 0.1) are read only from the config module; never hard-code them,
  in the API or in the front end.
- Error responses use the shape of API-010 and only the codes of API-011.
- Never return a Prisma object from a handler: map explicitly to the shapes of 5.3 (API-004).
- No `v-html` in Vue: player-facing texts are rendered with `{{ }}` (API-052).

## Front end

- Before writing or restyling a screen or a component in `frontend/`, read `docs/DESIGN.md`
  and follow it, including its "Do not" list and its small-screens section.
- Never hard-code a colour in a component. Use a theme variable from `frontend/src/style.css`; if none fits, add one there.
- If a change needs something DESIGN.md does not cover, or contradicts it, do not edit
  DESIGN.md in that PR: say so in the PR description. The team member in charge of Design
  updates DESIGN.md in a separate PR.

## Code and tests

- ESM project: relative imports end in `.js`; `import.meta.dirname`, not `__dirname`.
- Tests run on Vitest (`vi.fn()`, not `jest.fn()`).
- Name tests after the rule IDs they check: `it("ENG-024: ...")`.
- Database tests use unique data per test (`randomUUID()`) and never truncate shared tables.

## Workflow

- Branch from `dev` and open every Pull Request against `dev`, never `main` (OPS-030):
  `git fetch origin && git switch -c <branch> origin/dev`, then `gh pr create --base dev`.
- `main` is production: a merge into it deploys the site (OPS-032). It only receives the
  release, a Pull Request from `dev` merged with a merge commit (no squash, no rebase).
  Open a release only when asked to. Urgent fixes go through `dev` too.
- Never push directly to `dev` or `main`.
- One step per branch and per Pull Request; the PR title starts with the step ID
  (`P0: ...`).
- Stay in the step's scope. If you need something another step owns and it does not exist
  yet, write the smallest stub behind an interface.
- A PR that changes code needs a fresh, clean report from the `spec-reviewer` agent
  (`.claude/agents/spec-reviewer.md`), committed in `reviews/` with
  `node scripts/review.mjs record <report>`, never by hand (OPS-038). PRs that only touch
  `docs/`, `cases/`, `.claude/`, `reviews/`, Markdown files, `scripts/review.mjs` or
  `.github/workflows/spec-review.yml` are exempt.
- Trust the repository folder in Claude Code once, so the spec-reviewer Bash guard hook runs.

## Commands

In `api/` and in `frontend/`:

```bash
npm run lint
npm run build
npm run test
```

In `api/` only (end-to-end tests):

```bash
npm run test:e2e
```

At the repository root, `npm test` runs the tests of `scripts/`.

Before finishing a task, run lint, build and unit tests, plus e2e tests if you touched
routes or the database. All must pass.
