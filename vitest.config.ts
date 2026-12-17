import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // All test files share one database, so they run one after another.
    fileParallelism: false,
    globalSetup: 'tests/global-setup.ts',
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? 'postgres://deposit_ops:local_dev_only@127.0.0.1:5434/deposit_ops_test',
      PROCESSING_DELAY_MS: '0',
      DEMO_FAIL_FIRST_ATTEMPT: 'D1009',
    },
  },
});
