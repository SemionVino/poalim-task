// Uploads every file from make-edge-files.ts through the real API into its own database and reports what happened.
import { readFileSync } from 'node:fs';
import { setupDatabase } from './setup-db';

const url = new URL(process.env.DATABASE_URL ?? '');
url.pathname = '/deposit_ops_edge';
process.env.DATABASE_URL = url.toString();
process.env.PROCESSING_DELAY_MS = '0';
process.env.DEMO_FAIL_FIRST_ATTEMPT = 'D1009';
await setupDatabase(url.toString(), { reset: true });

const { buildApp } = await import('../src/server/app');
const { pool } = await import('../src/server/db');
const { claimAttempt, runAttempt } = await import('../src/server/processing/processing');

const app = buildApp();
const signIn = async (userId: string) =>
  String((await app.inject({ method: 'POST', url: '/api/session', payload: { userId } })).headers['set-cookie']).split(';')[0]!;
const cookies = { ops: await signIn('ops'), north: await signIn('north'), south: await signIn('south') };

async function upload(path: string, name: string) {
  const boundary = 'edge-boundary';
  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`),
    readFileSync(path),
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const started = Date.now();
  const res = await app.inject({ method: 'POST', url: '/api/batches', payload, headers: { cookie: cookies.ops, 'content-type': `multipart/form-data; boundary=${boundary}` } });
  return { status: res.statusCode, body: res.json(), ms: Date.now() - started };
}

await upload('data/deposits.xlsx', 'deposits.xlsx');
const main = await upload('data/edge-cases/edge-rows.xlsx', 'edge-rows.xlsx');
const rows = (await app.inject({ url: `/api/batches/${main.body.id}`, headers: { cookie: cookies.ops } })).json().rows as
  { rowNumber: number; outcome: string }[];
const expected = JSON.parse(readFileSync('data/edge-cases/expected.json', 'utf8')) as { row: number; expected: string; what: string }[];
const wrong = expected.filter((e) => rows.find((r) => r.rowNumber === e.row)?.outcome !== e.expected);
console.log(`edge-rows.xlsx: ${expected.length - wrong.length}/${expected.length} rows as expected, ${rows.length} rows reported`);
for (const w of wrong) console.log(`  row ${w.row} (${w.what}): expected ${w.expected}`);

for (const banker of [cookies.north, cookies.south]) {
  await app.inject({ method: 'POST', url: `/api/batches/${main.body.id}/start`, headers: { cookie: banker } });
}
for (let job = await claimAttempt(); job; job = await claimAttempt()) await runAttempt(job.attemptId);
const processed = await pool.query(`select deposit_id, amount::text, currency, status from deposits where batch_id = $1 order by deposit_id`, [main.body.id]);
console.log('Processed:', processed.rows.map((d) => `${d.deposit_id.slice(0, 12)}=${d.amount} ${d.currency} ${d.status}`).join(' | '));

// Every accepted deposit must also open on its details screen.
for (const d of processed.rows) {
  const owner = (await pool.query('select branch_id from deposits where deposit_id = $1', [d.deposit_id])).rows[0].branch_id;
  const res = await app.inject({ url: `/api/deposits/${encodeURIComponent(d.deposit_id)}`, headers: { cookie: owner === 'NORTH' ? cookies.north : cookies.south } });
  if (res.statusCode !== 200) console.log(`details ${res.statusCode}: ${d.deposit_id.slice(0, 30)} (${d.deposit_id.length} characters)`);
}
for (const name of ['wrong-sheet-name', 'missing-column', 'capitalised-headers', 'header-only', 'repeated-column', 'very-long-id', 'many-rows', 'קובץ-בעברית', 'not-excel', 'empty', 'too-large']) {
  const r = await upload(`data/edge-cases/${name}.xlsx`, `${name}.xlsx`);
  const detail = r.status === 200 ? `${r.body.fileName} ${JSON.stringify(r.body.counts)}` : JSON.stringify(r.body);
  console.log(`${name}: ${r.status} in ${r.ms}ms ${detail}`);
}
const taken = await pool.query(`select amount::text from deposits where deposit_id = 'F4'`);
console.log('repeated-column stored amount:', taken.rows[0]?.amount ?? 'none');
await app.close();
await pool.end();
