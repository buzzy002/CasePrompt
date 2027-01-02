# CasePrompt

**Solve the case. Then prove it.**

CasePrompt is a browser investigation game. You search a crime scene by typing what you do, in your own words, then you argue the case at trial with the evidence you found. An AI game master narrates every turn.

**Play it here: <https://caseprompt.gillesmaes.dev>**

![The landing page of CasePrompt: "Solve the case. Then prove it."](docs/images/landing.png)

> School project (IFOSUP Wavre). No payment is ever taken.

## How it plays

1. **Investigate.** There is no list of actions: write what you want to do. Every turn counts, and the number of turns is limited.
2. **Collect the evidence.** What you find goes into your evidence file. Some items prove something, others lead nowhere.
3. **Win the trial.** Go to trial when you are ready, or when you run out of turns. You have five replies to make your case, and you can only win with evidence you really found.

![The game screen: the scene, the evidence file and the history of the investigation](docs/images/investigation.png)

The first case is *Who killed Professor Bernaise?* You represent the prosecution.

> **Spoilers:** the files in `cases/` and `docs/Cases/` contain the solution.

## The AI narrates, the server decides

- The game state lives only in the database. The browser sends the player's text and nothing else.
- On each turn, the server tells the model which actions are possible now. The model picks one of them, or none, and writes the narration.
- The server checks every answer against the rules of the game. An invalid answer changes nothing in the story and does not use up a turn.
- Every narration is labelled "AI-generated", and no account data is sent to the model.

Administrators can manage players' plans, follow the cost of the model, read the call log, and simulate a failure of the AI for demos.

![The administrator page: the list of users and the simulated failure switch](docs/images/admin.png)

## Tech stack

| Part | Built with |
| --- | --- |
| Front end (`frontend/`) | Vue 3, Vite, Pinia, Tailwind CSS |
| API (`api/`) | NestJS, Prisma, Zod |
| Database | PostgreSQL 17 |
| AI | Any model on [OpenRouter](https://openrouter.ai), or a built-in fake provider for development |
| Tests | Vitest |

## Run it locally

You need Node.js 26 and Docker.

**1. Start the database**, from the root of the repository:

```bash
docker compose -f compose.dev.yml up -d
```

**2. Prepare the API:**

```bash
cd api
npm ci
cp .env.example .env
```

Generate a secret and paste it after `JWT_SECRET=` in `api/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Then create the tables, load the case and start the API:

```bash
npx prisma generate
npm run db:deploy
npm run db:seed
npm run start:dev
```

**3. Start the front end**, in a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173> and sign in with a development account. The password of both is `password123`.

| Account | Role |
| --- | --- |
| `player@caseprompt.local` | Player |
| `admin@caseprompt.local` | Administrator |

### Play with a real AI

By default, `AI_PROVIDER=fake`: the narration is always the same and no action is triggered. This is enough to work on the code, not to solve a case. To really play, set these values in `api/.env` and restart the API. Calls to OpenRouter are paid.

```ini
AI_PROVIDER=openrouter
OPENROUTER_API_KEY=your-key
OPENROUTER_MODEL=the-model-id
```

### Front end only

To work on the interface without the API or the database, copy `frontend/.env.example` to `frontend/.env.local`: the front end then runs on an in-memory mock.

## Tests

In `api/` and in `frontend/`:

```bash
npm run lint
npm run build
npm run test
```

The end-to-end tests of the API need the database and the fake provider. In `api/`:

```bash
AI_PROVIDER=fake npm run test:e2e
```

## Documentation

- [Specification](docs/SPEC.md): the rules of the game and of the code. It is normative.
- [Design](docs/DESIGN.md): colours, typography and components.
- [API guide](api/README.md): database, case files, prompt tests and administrators.
- [Demo checklist](docs/demo-checklist.md): what to check before a presentation. It contains spoilers.
- [Ideas for improvement](docs/IDEAS.md): optional ideas for later.

## Contributing

One step per branch and per Pull Request. Pull Requests target `dev`; `main` is production and only receives releases from `dev`. Changes to the code must follow the [specification](docs/SPEC.md) and carry a clean spec review. [CLAUDE.md](CLAUDE.md) describes the conventions and the workflow.
