// A database of one test file's own: a new PostgreSQL schema with every migration, for
// code that acts on whole tables (case:load --all retires every case without a file,
// CASE-037) or writes fixed rows (the seed). Never on the shared tables.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { currentEnvironment } from '../../src/config/config.js';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { createTestPrisma, testConfig } from './db.js';

const API_DIR = join(import.meta.dirname, '..', '..');

export interface IsolatedDatabase {
  prisma: PrismaClient;
  /** Deletes the schema and disconnects. */
  drop: () => Promise<void>;
}

export async function createIsolatedDatabase(): Promise<IsolatedDatabase> {
  const schema = `test_${randomUUID().replaceAll('-', '')}`;
  const drop = async () => {
    const admin = createTestPrisma();
    try {
      // The name is generated above, never an input.
      await admin.$executeRawUnsafe(
        `DROP SCHEMA IF EXISTS "${schema}" CASCADE`,
      );
    } finally {
      await admin.$disconnect();
    }
  };

  const url = new URL(testConfig().databaseUrl);
  url.searchParams.set('schema', schema);
  try {
    execFileSync(
      process.execPath,
      [
        join(API_DIR, 'node_modules/prisma/build/index.js'),
        'migrate',
        'deploy',
      ],
      {
        cwd: API_DIR,
        env: { ...currentEnvironment(), DATABASE_URL: url.href },
        stdio: 'pipe',
      },
    );
  } catch (error) {
    await drop();
    throw error;
  }

  // `schema` is for the queries Prisma writes, `search_path` for the raw ones.
  url.searchParams.delete('schema');
  url.searchParams.set('options', `-c search_path=${schema}`);
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url.href }, { schema }),
  });
  return {
    prisma,
    drop: async () => {
      await prisma.$disconnect();
      await drop();
    },
  };
}
