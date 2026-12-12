import { defineConfig } from 'vitest/config';

// Root tests cover scripts/ only; api/ and frontend/ run their own Vitest.
export default defineConfig({
  test: {
    include: ['scripts/**/*.test.mjs'],
  },
});
