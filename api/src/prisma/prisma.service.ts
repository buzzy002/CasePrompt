import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { AppConfig } from '../config/config.js';
import { PrismaClient } from '../generated/prisma/client.js';

// The only access to PostgreSQL (chapter 4). The connection is opened lazily,
// on the first query.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  // SEC-004: DATABASE_URL comes from the config module, which refuses to start
  // without it.
  constructor(config: AppConfig) {
    super({
      adapter: new PrismaPg({ connectionString: config.databaseUrl }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
