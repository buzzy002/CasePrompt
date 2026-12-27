// `npm run db:seed` (step B2): local development data. Idempotent, never in
// production. Creates two accounts and loads every case file of cases/ (CASE-001) with
// the loader (loadCase), so an existing case is updated as CASE-034 allows. Test
// fixtures are never seeded: they are for tests only (CASE-001, CASE-022).
import 'dotenv/config';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  CASES_DIR,
  imagesDirOf,
  listCaseFiles,
  readCaseFile,
} from '../src/cases/case-files.js';
import {
  CaseHasGamesError,
  CaseLoadError,
  loadCase,
} from '../src/cases/case.loader.js';
import { loadSeedConfig, type SeedConfig } from '../src/config/config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { Role } from '../src/generated/prisma/enums.js';

export const SEED_ACCOUNTS: readonly { email: string; role: Role }[] = [
  { email: 'admin@caseprompt.local', role: 'ADMINISTRATOR' },
  { email: 'player@caseprompt.local', role: 'PLAYER' },
];

export class SeedRefusedError extends Error {
  constructor() {
    super('The seed never runs when NODE_ENV=production.');
    this.name = 'SeedRefusedError';
  }
}

/** CASE-034: a case has games its new file would break. The seed never deletes them. */
export class SeedCaseRefusedError extends Error {
  constructor(path: string, cause: CaseHasGamesError) {
    super(
      `${cause.message}\n` +
        'To delete the games of this case and load it anyway (CASE-036), run:\n' +
        `  npm run case:load -- "${path}" --reset-games`,
      { cause },
    );
    this.name = 'SeedCaseRefusedError';
  }
}

export interface SeedOptions {
  /** Default: cases/ (CASE-001). Only tests pass another folder. */
  casesDir?: string;
  log?: (line: string) => void;
}

export async function seed(
  config: SeedConfig,
  db: PrismaClient,
  { casesDir = CASES_DIR, log = console.log }: SeedOptions = {},
): Promise<void> {
  if (config.isProduction) {
    throw new SeedRefusedError();
  }

  // SEC-005: the library's default cost, as in the application.
  const hasher = new PasswordHasher();
  for (const { email, role } of SEED_ACCOUNTS) {
    if (await db.user.findUnique({ where: { email } })) {
      log(`user ${email}: already there`);
      continue;
    }
    await db.user.create({
      data: {
        email,
        role,
        passwordHash: await hasher.hash(config.seedPassword),
      },
    });
    log(`user ${email}: created (${role})`);
  }

  const files = listCaseFiles(casesDir);
  if (files.length === 0) {
    log(`no case file in ${casesDir}: no case loaded`);
    return;
  }
  // CASE-022: the images of cases/ are in cases/images/.
  const imagesDir = imagesDirOf(casesDir);
  for (const path of files) {
    const { json, errors } = readCaseFile(path, imagesDir);
    if (errors.length > 0) {
      throw new CaseLoadError(`${path} is not valid:`, errors);
    }
    try {
      const { id, status } = await loadCase(db, json, { imagesDir });
      log(`case ${id}: ${status}`);
    } catch (error) {
      throw error instanceof CaseHasGamesError
        ? new SeedCaseRefusedError(path, error)
        : error;
    }
  }
}

if (import.meta.main) {
  let db: PrismaClient | undefined;
  try {
    const config = loadSeedConfig();
    db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: config.databaseUrl }),
    });
    await seed(config, db);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await db?.$disconnect();
  }
}
