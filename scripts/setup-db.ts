// Creates the database, its tables, the demo users and the procedure index. Safe to run again; --reset deletes all data first.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { bankToday } from '../src/server/bank-date';
import { indexCheckedPolicies } from '../src/server/policies/index-policies';

const DEMO_USERS = [
  { id: 'north', name: 'נועה, בנקאית סניף צפון', role: 'banker', branches: ['NORTH'] },
  { id: 'south', name: 'סער, בנקאי סניף דרום', role: 'banker', branches: ['SOUTH'] },
  { id: 'ops', name: 'עדי, תפעול', role: 'ops', branches: ['NORTH', 'SOUTH'] },
  { id: 'manager', name: 'מאיה, מנהלת', role: 'manager', branches: ['NORTH', 'SOUTH'] },
];

async function createDatabaseIfMissing(url: string): Promise<void> {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  target.pathname = '/postgres';
  const client = new pg.Client({ connectionString: target.toString() });
  await client.connect();
  try {
    const found = await client.query('select 1 from pg_database where datname = $1', [name]);
    if (found.rowCount === 0) await client.query(`create database ${pg.escapeIdentifier(name)}`);
  } finally {
    await client.end();
  }
}

export async function setupDatabase(url: string, opts: { reset?: boolean; policies?: string } = {}): Promise<void> {
  await createDatabaseIfMissing(url);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('begin');
    if (opts.reset) await client.query('drop schema public cascade; create schema public;');
    const exists = await client.query(`select to_regclass('public.users') as t`);
    if (exists.rows[0].t === null) await client.query(readFileSync('db/schema.sql', 'utf8'));
    for (const u of DEMO_USERS) {
      await client.query(
        `insert into users (id, name, role) values ($1, $2, $3)
         on conflict (id) do update set name = excluded.name, role = excluded.role`,
        [u.id, u.name, u.role],
      );
      await client.query('delete from user_branches where user_id = $1', [u.id]);
      await client.query('insert into user_branches (user_id, branch_id) select $1, unnest($2::text[])', [
        u.id,
        u.branches,
      ]);
    }
    await indexCheckedPolicies(client, opts.policies ?? 'policies', bankToday());
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing. Copy .env.example to .env first.');
  const reset = process.argv.includes('--reset');
  await setupDatabase(url, { reset });
  console.log(reset ? 'Database reset and ready.' : 'Database ready.');
}
