// npm run metrics:resolve -- <id> "what was done"   Closes one item from the gap list.
import { pool } from '../src/server/db';
import { resolveGap } from '../src/server/metrics';

try {
  const [id = '', ...note] = process.argv.slice(2);
  await resolveGap(id, note.join(' '));
  console.log(`Closed ${id}.`);
} catch (err) {
  console.error(`${(err as Error).message}\nUsage: npm run metrics:resolve -- <id> "what was done"`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
