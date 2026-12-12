import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// The only access to PostgreSQL (chapter 4). The connection is opened lazily,
// on the first query.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: requireDatabaseUrl() }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

// SEC-004: DATABASE_URL is a secret from the environment, required in every
// environment; the API refuses to start without it. It is not a tunable constant
// of section 0.1. TODO(A1): move this check into the config module.
function requireDatabaseUrl(): string {
  const url = process.env['DATABASE_URL']?.trim();
  if (!url) {
    throw new Error(
      'DATABASE_URL is missing: set it in the environment (see api/.env.example).',
    );
  }
  return url;
}
