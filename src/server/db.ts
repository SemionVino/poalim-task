import pg from 'pg';

// Return DATE columns as plain text. The default turns them into local midnight, which can shift the day.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
// Identity columns are bigint; they stay far below the safe integer limit here.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Copy .env.example to .env first.');
}

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
// Without a listener, a dropped idle connection would crash the process.
pool.on('error', (err) => console.error('Idle database connection failed:', err.message));

export type Db = pg.Pool | pg.PoolClient;

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch((e: Error) => (broken = e));
    throw err;
  } finally {
    client.release(broken);
  }
}
