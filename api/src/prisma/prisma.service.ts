import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// The only access to PostgreSQL (chapter 4). The connection is opened lazily,
// on the first query.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      // DATABASE_URL is a secret from the environment (SEC-004), not a tunable
      // constant of section 0.1. TODO(A1): read it from the config module, which
      // will also refuse to start when it is missing.
      adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
