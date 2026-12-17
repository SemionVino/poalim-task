import { setupDatabase } from '../scripts/setup-db';

export default async function () {
  const url =
    process.env.TEST_DATABASE_URL ?? 'postgres://deposit_ops:local_dev_only@127.0.0.1:5434/deposit_ops_test';
  // Tests wipe their database, so refuse to run against anything that is not clearly a test database.
  if (!new URL(url).pathname.endsWith('_test')) throw new Error('Test database name must end with _test');
  await setupDatabase(url, { reset: true });
}
