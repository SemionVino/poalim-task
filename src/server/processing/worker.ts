// The background process: take an attempt, process it, repeat. Several can run at the same time.
import { setTimeout as sleep } from 'node:timers/promises';
import { pool } from '../db';
import { claimAttempt, runAttempt } from './processing';

const IDLE_MS = 500;
const ERROR_MS = 3000;

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => (stopping = true));

console.log('Worker ready');
while (!stopping) {
  try {
    const job = await claimAttempt();
    if (job) console.log(`${job.depositId} attempt ${job.attemptId}: ${await runAttempt(job.attemptId)}`);
    else await sleep(IDLE_MS);
  } catch (err) {
    // For example the database restarting. An attempt left open is claimed again once its lease ends.
    console.error('Worker error, will try again:', (err as Error).message);
    await sleep(ERROR_MS);
  }
}
await pool.end();
console.log('Worker stopped');
