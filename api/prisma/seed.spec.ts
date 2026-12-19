// Unit tests of the seed (step B2), on a fake database: the seed writes fixed
// accounts and case ids, so it never runs against the shared test database.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEV_SEED_PASSWORD, type SeedConfig } from '../src/config/config.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { caseFiles, SeedRefusedError, seed, SEED_ACCOUNTS } from './seed.js';

const DEV: SeedConfig = {
  isProduction: false,
  databaseUrl: 'postgresql://unused',
  seedPassword: DEV_SEED_PASSWORD,
};

/** A database where every user and every case already exists. */
function fullDatabase() {
  return {
    user: {
      findUnique: vi.fn().mockResolvedValue({ id: 'u' }),
      create: vi.fn(),
    },
    case: {
      findUnique: vi.fn().mockResolvedValue({ id: 'c' }),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  };
}

describe('seed', () => {
  it('step B2: refuses to run when NODE_ENV=production, before touching the database', async () => {
    const db = fullDatabase();
    await expect(
      seed({ ...DEV, isProduction: true }, db as unknown as PrismaClient),
    ).rejects.toBeInstanceOf(SeedRefusedError);
    expect(db.user.findUnique).not.toHaveBeenCalled();
    expect(db.case.findUnique).not.toHaveBeenCalled();
  });

  it('step B2: is idempotent, existing accounts and cases are left as they are', async () => {
    const db = fullDatabase();
    const log = vi.fn();
    await seed(DEV, db as unknown as PrismaClient, log);
    expect(db.user.create).not.toHaveBeenCalled();
    expect(db.case.create).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.case.findUnique).toHaveBeenCalledWith({
      where: { id: 'test-office' },
    });
    expect(log).toHaveBeenCalledWith('case test-office: already there');
  });

  it('SEC-005: creates the missing accounts with a real password hash, never the password', async () => {
    const db = fullDatabase();
    db.user.findUnique.mockResolvedValue(null);
    db.user.create.mockResolvedValue({});
    await seed(DEV, db as unknown as PrismaClient, vi.fn());
    expect(db.user.create).toHaveBeenCalledTimes(SEED_ACCOUNTS.length);
    for (const [index, account] of SEED_ACCOUNTS.entries()) {
      const { data } = db.user.create.mock.calls[index][0];
      expect(data.email).toBe(account.email);
      expect(data.role).toBe(account.role);
      // The library's default cost (ln=17), never the cheap test cost.
      expect(data.passwordHash).toMatch(/^\$scrypt\$ln=17,/);
      expect(data.passwordHash).not.toContain(DEV_SEED_PASSWORD);
    }
  }, 30_000);
});

describe('caseFiles', () => {
  it('CASE-001: lists every cases/*.json except case.schema.json and subfolders', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cases-'));
    for (const name of [
      'b-case.json',
      'a-case.json',
      'case.schema.json',
      'notes.md',
    ]) {
      writeFileSync(join(dir, name), '{}');
    }
    try {
      expect(caseFiles(dir)).toEqual([
        join(dir, 'a-case.json'),
        join(dir, 'b-case.json'),
      ]);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('CASE-001: no cases/ folder means no case file', () => {
    expect(caseFiles(join(tmpdir(), 'no-such-folder-for-caseprompt'))).toEqual(
      [],
    );
  });
});
