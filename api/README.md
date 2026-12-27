<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Database, seed and tests

Everything below runs in `api/`, except the first command, which runs at the root of the repository.

1. Start the local PostgreSQL of `compose.dev.yml` (development only, bound to `127.0.0.1:5432`):

   ```bash
   docker compose -f compose.dev.yml up -d
   ```

2. Create `api/.env` from the example. Its `DATABASE_URL` points at that database; set `JWT_SECRET` to start the API (SEC-004).

   ```bash
   cp .env.example .env
   ```

3. Apply the migrations (DATA-001):

   ```bash
   npm run db:migrate
   ```

4. Seed the development data:

   ```bash
   npm run db:seed
   ```

   The seed creates `admin@caseprompt.local` (`ADMINISTRATOR`) and `player@caseprompt.local` (`PLAYER`) with the password `SEED_PASSWORD` (default `password123`, development only), and loads every case file of `cases/` (CASE-001), with its images from `cases/images/` (CASE-022). With no case file, it loads no case and says so. Test fixtures are never seeded: they are for tests only. It is idempotent: existing accounts are left as they are, and cases are loaded as `case:load` does (see [Case files](#case-files)). When a case has games that its new file would break, the seed fails and suggests `case:load --reset-games` (CASE-034). It refuses to run when `NODE_ENV=production`.

5. Run the tests:

   ```bash
   npm run test       # unit tests, no database
   npm run test:e2e   # database and HTTP tests: needs steps 1 to 3
   ```

Database tests create their own rows with the factories of `test/factories/` (`createUser`, `createCase`, `createGame`, `createTurn`, `createAiCall`), which give every row unique data, and delete only those rows afterwards (`deleteTestRows`): shared tables are never truncated. The factories only build states the engine can reach; `{ unsafe: true }` builds an invalid one on purpose, for tests of the engine's own checks. `assertGameInvariants` checks a stored game against ENG-001 to ENG-007 and DATA-005, with the engine's own `checkInvariants` (`src/engine/invariants.ts`). The test case lives in `test/fixtures/`, never in `cases/`, which CI checks and production loads (CASE-001, OPS-036).

## Case files

`npm run case:check` validates the case files of `cases/` without a database (CASE-030), and reports every error at once, each with its path in the file (CASE-031):

```bash
npm run case:check                              # every case file of cases/, as CI does (CASE-032)
npm run case:check -- ../cases/ceo-office.json  # only the files given, relative to api/
```

`npm run case:load` validates case files, then imports them into the database, all in one transaction (CASE-030, CASE-033). It needs `DATABASE_URL`. When a file is invalid or refused, it changes nothing and exits with a non-zero code:

```bash
npm run case:load -- ../cases/ceo-office.json                # create or update these cases
npm run case:load -- --all                                   # every case file, then retire the cases without one (CASE-037)
npm run case:load -- ../cases/ceo-office.json --reset-games  # delete the games of these cases first (CASE-036)
```

When a case has games, only its texts, new actions, items or endings, and a higher `action_limit` are accepted; every other change is listed and refused (CASE-034). `--reset-games` allows any change, but is refused when `NODE_ENV=production`.

The format is defined in `src/cases/case.schema.ts`. After changing it, regenerate `cases/case.schema.json`, the JSON Schema editors use, and commit it: `case:check` fails when it is out of date (CASE-002).

```bash
npm run case:schema
```

## Prompt trap tests

After changing a file of `prompts/`, play the traps of `prompts/traps.json` against the real model (AI-070) and commit the `prompts/trap-results.json` it writes (AI-071):

```bash
npm run prompts:trap
```

It needs `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` in `.env`, and uses the real model even with `AI_PROVIDER=fake`. Each run makes one paid call per trap, so it never runs in CI or in the tests. It exits with an error when a trap fails. The checks a trap can use are listed at the top of `scripts/traps.ts`.

CI never calls the model: on a Pull Request that changes `prompts/`, `node scripts/check-traps.mjs` only checks that the committed results are there, match the files, and all passed (AI-072).

## Administrators

Roles change on the server only, never through the API (API-030):

```bash
npm run make-admin -- <email>            # makes the account ADMINISTRATOR
npm run make-admin -- <email> --demote   # back to PLAYER, and clears its simulated failure (DATA-023)
```

The script only needs `DATABASE_URL`. The change applies on the next request, without logging in again (API-002).

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
