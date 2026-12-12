import { loadConfig } from '../config/config.js';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  it('SEC-004: takes DATABASE_URL from the config module, without connecting yet', async () => {
    const config = loadConfig({
      JWT_SECRET: 'x'.repeat(32),
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      AI_PROVIDER: 'fake',
    });
    let prisma: PrismaService | undefined;
    expect(() => {
      prisma = new PrismaService(config);
    }).not.toThrow();
    await prisma?.$disconnect();
  });
});
