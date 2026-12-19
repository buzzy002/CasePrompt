// `npm run db:seed` (step B2): local development data. Idempotent, never in
// production. Creates two accounts and every case file of cases/ (CASE-001), so a
// demo can play a case before the loader exists. Test fixtures are never seeded:
// they are for tests only (CASE-001, CASE-022).
//
// Until the loader (steps B4, B6) exists, cases are written by the test factory
// createCase, which runs none of the checks of 2.4; step B6 switches this seed to
// the loader.
import 'dotenv/config';
import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadSeedConfig, type SeedConfig } from '../src/config/config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { Role } from '../src/generated/prisma/enums.js';
import { readCaseFile } from '../test/factories/case-file.js';
import { createCase } from '../test/factories/case.js';

/** CASE-001: the case files live in cases/ at the root of the repository. */
export const CASES_DIR = join(import.meta.dirname, '..', '..', 'cases');
/** CASE-003, CASE-022: their images, in the images/ subfolder. */
const IMAGES_SUBFOLDER = 'images';
/** CASE-001: in cases/, the one JSON file that is not a case file. */
const SCHEMA_FILE = 'case.schema.json';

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

/** CASE-001: every cases/*.json except the schema, each named after its id. */
export function caseFiles(dir: string = CASES_DIR): string[] {
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json') && name !== SCHEMA_FILE)
    .sort()
    .map((name) => join(dir, name));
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

  const files = caseFiles(casesDir);
  if (files.length === 0) {
    log(`no case file in ${casesDir}: no case loaded`);
    return;
  }
  // CASE-022: the images of cases/ are in cases/images/.
  const imagesDir = join(casesDir, IMAGES_SUBFOLDER);
  for (const path of files) {
    const file = readCaseFile(path);
    // CASE-001: the file name equals the file's id.
    if (`${file.id}.json` !== basename(path)) {
      throw new Error(`${path}: the file name must be ${file.id}.json`);
    }
    if (await db.case.findUnique({ where: { id: file.id } })) {
      log(`case ${file.id}: already there`);
      continue;
    }
    await createCase(db, file, { id: file.id, imagesDir });
    log(`case ${file.id}: created`);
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
