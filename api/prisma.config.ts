import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma CLI configuration (migrate, generate, validate).
// DATABASE_URL comes from the environment (SEC-004); see api/.env.example.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // `npx prisma db seed`, same as `npm run db:seed` (step B2).
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
  },
});
