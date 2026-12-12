import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('SEC-004: refuses to start when DATABASE_URL is missing', () => {
    vi.stubEnv('DATABASE_URL', undefined);
    expect(() => new PrismaService()).toThrow(/DATABASE_URL is missing/);
  });

  it('SEC-004: refuses to start when DATABASE_URL is empty or blank', () => {
    vi.stubEnv('DATABASE_URL', '');
    expect(() => new PrismaService()).toThrow(/DATABASE_URL is missing/);
    vi.stubEnv('DATABASE_URL', '   ');
    expect(() => new PrismaService()).toThrow(/DATABASE_URL is missing/);
  });

  it('SEC-004: starts when DATABASE_URL is set, without connecting yet', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@localhost:5432/db');
    let prisma: PrismaService | undefined;
    expect(() => {
      prisma = new PrismaService();
    }).not.toThrow();
    await prisma?.$disconnect();
  });
});
