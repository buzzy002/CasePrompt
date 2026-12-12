import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Loads api/.env, so the database tests get DATABASE_URL (SEC-004).
    setupFiles: ['dotenv/config'],
  },
});
