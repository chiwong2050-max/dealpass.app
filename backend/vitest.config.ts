import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // Only backend tests run here; the root config handles the frontend.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    globalSetup: ['./src/test/globalSetup.ts'],
    setupFiles: ['./src/test/setup.ts'],
    // The integration tests share one SQLite file and some (posting a deal)
    // hash a password, so give each test a little more headroom on slow or
    // contended machines. The default 5s was occasionally too tight.
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
