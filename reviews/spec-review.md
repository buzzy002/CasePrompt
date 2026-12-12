Branch feat/b1-db-models compared as `origin/main...HEAD`, 17 files reviewed (`reviews/` left out). No uncommitted changes.

OPS-038 OK: `scripts/review.mjs` and `.github/workflows/spec-review.yml` both exist.

### .gitignore

- SEC-004 OK: `.env` and `.env.*` stay ignored with `!.env.example` kept, and the generated Prisma client is ignored, not committed (.gitignore:9-15).

### api/.env.example

- SEC-004 OK: the file lists every variable the API reads now (`PORT` from main.ts, `DATABASE_URL` from prisma.service.ts and prisma.config.ts), each with a comment (.env.example:4-12).
- SEC-004 OK: the `DATABASE_URL` value is the local default from compose.dev.yml, and the comments say it is for development only, as v1.12 allows (.env.example:9-12).
- Section 0 / 0.1 OK: the comments are in English and no constant from 0.1 appears.

### api/package-lock.json

No rule applies.

### api/package.json

- DATA-001 OK: `db:migrate` / `db:deploy` run Prisma Migrate on `prisma/schema.prisma`, and `prebuild` regenerates the client from it (package.json:10, 24-25).
- OPS-033 WARNING: the `prisma` CLI is only a devDependency, so a production image installed with `--omit=dev` could not run `prisma migrate deploy` (or load prisma.config.ts) at startup; the deploy step should keep it available (package.json:49).

### api/prisma.config.ts

- SEC-004 OK: the CLI reads `DATABASE_URL` only from the environment (dotenv loads it), and the URL is not hard-coded (prisma.config.ts:1, 11-13).
- DATA-001 OK: the config points to `prisma/schema.prisma` as the single schema and to `prisma/migrations` (prisma.config.ts:7-10).

### api/prisma/migrations/20261212192017_init/migration.sql

- DATA-001 OK: the migration ships in the same PR as the schema, and its tables, enums, unique indexes and foreign keys match schema.prisma (migration.sql:1-329).
- DATA-006 OK: `Game.userId` and the `gameId` foreign keys of GameAction, GameItem, Condition and Turn are `ON DELETE CASCADE`, and `AiCall.userId` / `AiCall.gameId` are `ON DELETE SET NULL` (migration.sql:266, 275-299).
- DATA-007 OK: `GameAction.actionId`, `GameItem.itemId`, `Turn.actionId` and `Game.endingId` are `ON DELETE RESTRICT` (migration.sql:272, 278, 284, 293).
- DATA-008 OK: `costUsd` and `costEur` are `DECIMAL(12,8)`, not floating point (migration.sql:160-161).

### api/prisma/migrations/migration_lock.toml

- DATA-001 OK: the generated lock file of Prisma Migrate is committed with the migration (migration_lock.toml:1-3).

### api/prisma/schema.prisma

- 4.2 OK: compared field by field against 4.2, every enum, model name, field name, type, optionality, default, relation name and `onDelete` is identical; the only additions are the generator/datasource blocks, which 4.2 leaves open (schema.prisma:14-233).
- DATA-002 OK: every enum value is in capitals (schema.prisma:14-46).
- DATA-003 OK: ids are `@default(uuid())`, except `Case.id` (file id) and the composite keys of GameAction / GameItem, and `code` is `@@unique([caseId, code])` on Action, Item and Ending (schema.prisma:64-135, 170, 180).
- DATA-004 OK: `done`, `items` and `conditions` map to GameAction, GameItem and Condition (with `position`), and every other state field is a Game column (schema.prisma:139-193).
- DATA-006 OK: the user→game, game→child and AiCall `SetNull` delete behaviours are as specified (schema.prisma:142, 165, 175, 186, 198, 216, 218).
- DATA-007 OK: the four references to case content held by a game are `onDelete: Restrict` (schema.prisma:150, 167, 177, 204).
- DATA-008 OK: money fields are `Decimal @db.Decimal(12, 8)` (schema.prisma:223-224).
- DATA-009 OK (schema part): `Game.turnStartedAt DateTime?` exists for the turn lock; no engine claims it yet (schema.prisma:151).
- DATA-005, DATA-020 to DATA-024, OPS-003: not applicable yet; no engine, loader or game-creation code exists, so there is nothing to block and no test is due.

### api/src/app.module.ts

- Section 0 OK: PrismaModule is imported with an ESM `.js` relative path, and nothing else changes (app.module.ts:4, 7).

### api/src/main.ts

- SEC-004 OK: `dotenv/config` is the first import, so `api/.env` fills the environment before any module reads it, and dotenv does not override variables already set in production (main.ts:1-2).
- SEC-001 WARNING: Express `trust proxy` is still not set to `1`; this gap was already in `main` and the B1 change does not touch it, but it must be set before rate limiting (API-012) or any IP-based logic lands (main.ts:7).

### api/src/prisma/prisma.module.ts

- Section 0 OK: the module is global and exports PrismaService, and its comment is in English (prisma.module.ts:1-10).

### api/src/prisma/prisma.service.spec.ts

- SEC-004 OK: the tests named after the rule check that construction fails when `DATABASE_URL` is missing, empty or blank, and succeeds without a connection when it is set; they use Vitest `vi.stubEnv` (prisma.service.spec.ts:8-27).

### api/src/prisma/prisma.service.ts

- SEC-004 OK: `DATABASE_URL` comes only from the environment, and a missing or blank value throws at construction, so the API refuses to start (prisma.service.ts:11, 23-31).
- AI-003 / SEC-008 analogue OK: the error message names the variable but never includes its value (prisma.service.ts:26-28).
- 0.1 OK: `DATABASE_URL` is a deployment secret, not a tunable constant from 0.1, so reading it here breaks no rule; the TODO moves it to the config module in A1 (prisma.service.ts:20-22).
- API-004 / API-010 / API-011: not applicable; no handler or HTTP error response is added.

### api/test/schema.e2e-spec.ts

- DATA-006 OK: against a real database, deleting a user removes their games, GameAction, GameItem, Condition and Turn rows, keeps case content, and keeps AiCall rows with `userId` / `gameId` null and costs intact (schema.e2e-spec.ts:117-188).
- DATA-007 OK: deleting an action, item or ending that GameAction, Turn.actionId, GameItem or Game.endingId references fails with P2003, and an unreferenced one can be deleted (schema.e2e-spec.ts:190-272).
- DATA-003 OK: generated UUIDs, `Case.id` as the given id, and `code` unique per case only are all checked (schema.e2e-spec.ts:274-297).
- CLAUDE.md test conventions OK: every row uses `randomUUID()` data (a case id that matches the pattern from 2.3, under 50 characters), and cleanup deletes only this test's rows, never truncating (schema.e2e-spec.ts:40-50, 52-108).

### api/vitest.config.e2e.ts

- SEC-004 OK: e2e tests load `api/.env` through `dotenv/config` as a setup file, so `DATABASE_URL` comes from the environment (vitest.config.e2e.ts:9-10).

### compose.dev.yml

- OPS-035 OK: the dev-only PostgreSQL port is bound to `127.0.0.1`, so the weak dev credentials cannot be reached from the network; production stays in `deploy/` (compose.dev.yml:1, 11-13).

### docs/SPEC.md

No rule applies.

```json
{"blockers": 0, "missingTests": 0, "warnings": 2, "verdict": "PASS"}
```
