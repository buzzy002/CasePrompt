// `npm run make-admin -- <email> [--demote]` (API-030): makes an existing account
// ADMINISTRATOR, or with --demote PLAYER (and clears its simulated failure,
// DATA-023). Runs on the server; there is no API route for roles.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { ConfigError, loadDatabaseConfig } from '../src/config/config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  changeRole,
  MAKE_ADMIN_USAGE,
  parseMakeAdminArgs,
} from '../src/users/make-admin.js';

const args = parseMakeAdminArgs(process.argv.slice(2));
if (args === null) {
  console.error(MAKE_ADMIN_USAGE);
  process.exit(1);
}

let databaseUrl: string;
try {
  databaseUrl = loadDatabaseConfig().databaseUrl;
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});
try {
  const role = await changeRole(db, args);
  if (role === null) {
    console.error(`No account with the email ${args.email}.`);
    process.exitCode = 1;
  } else {
    console.log(`${args.email} is now ${role}.`);
  }
} finally {
  await db.$disconnect();
}
