// Reloads the procedures after a file in policies/ changed. Deposits and history are not touched.
import pg from 'pg';
import { reloadPolicies } from '../src/server/policies/index-policies';
import { bankToday } from '../src/server/policies/policies';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is missing. Copy .env.example to .env first.');
const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  const { documents, rule } = await reloadPolicies(db, 'policies', bankToday());
  for (const d of documents) console.log(`Loaded ${d.id} v${d.version} (${d.status})`);
  console.log(`Rule in force today: ${rule.currency} ${rule.threshold} and above goes to review (DEP-POLICY v${rule.version})`);
} catch (err) {
  console.error(`Not loaded, the previous procedures are still in use.\n${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  await db.end();
}
