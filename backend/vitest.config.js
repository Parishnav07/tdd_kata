import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/setup/globalSetup.js'],
    // All test files share one real PostgreSQL database, so run them serially.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 120000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      exclude: ['src/server.js', 'src/db/seedAdmin.js'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
