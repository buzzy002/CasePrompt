// `npm run case:load -- <file...>` or `-- --all` (CASE-030, OPS-036): validates case
// files, then imports them into the database. `--reset-games` deletes the games of the
// loaded cases first, never in production (CASE-036). Paths are relative to api/.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  CASE_LOAD_USAGE,
  parseCaseLoadArgs,
  runCaseLoad,
} from '../src/cases/case-load.js';
import { loadDatabaseConfig } from '../src/config/config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

const args = parseCaseLoadArgs(process.argv.slice(2));
if (args === null) {
  console.error(CASE_LOAD_USAGE);
  process.exit(1);
}

let db: PrismaClient | undefined;
try {
  const { databaseUrl, isProduction } = loadDatabaseConfig();
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  process.exitCode = await runCaseLoad(db, args, { isProduction });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db?.$disconnect();
}
