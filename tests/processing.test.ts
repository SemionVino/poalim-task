import { beforeEach, describe, expect, test } from 'vitest';
import { pool } from '../src/server/db';
import { ingestWorkbook } from '../src/server/intake/intake';
import { decide } from '../src/server/processing/decide';
import { claimAttempt, retryDeposit, runAttempt, startBatch } from '../src/server/processing/processing';
import { drainQueue, processedSample, resetDb, SAMPLE, users } from './helpers';

beforeEach(resetDb);

const upload = async () => (await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE)).id;
const statuses = async () =>
  Object.fromEntries((await pool.query('select deposit_id, status from deposits')).rows.map((r) => [r.deposit_id, r.status]));
const attempts = async (depositId?: string) =>
  (await pool.query('select * from processing_attempts where $1::text is null or deposit_id = $1 order by id', [depositId ?? null])).rows;
const events = async (depositId: string) =>
  (await pool.query('select * from deposit_events where deposit_id = $1 order by id', [depositId])).rows;

describe('the amount rule', () => {
  const rule = { documentId: 'DEP-POLICY', version: 3, section: 2, currency: 'ILS', threshold: '50000.00' };
  test.each([
    ['50000.00', 'ILS', 'REVIEW_REQUIRED', 'AT_OR_ABOVE_THRESHOLD'],
    ['70000.00', 'ILS', 'REVIEW_REQUIRED', 'AT_OR_ABOVE_THRESHOLD'],
    ['49999.99', 'ILS', 'COMPLETED', 'BELOW_THRESHOLD'],
    ['50000.00', 'USD', 'COMPLETED', 'CURRENCY_NOT_IN_RULE'],
    ['999999999999.99', 'ILS', 'REVIEW_REQUIRED', 'AT_OR_ABOVE_THRESHOLD'],
  ])('%s %s becomes %s', (amount, currency, status, reasonCode) => {
    expect(decide({ amount, currency }, rule)).toMatchObject({
      status, reasonCode, policy: { documentId: 'DEP-POLICY', version: 3, section: 2 },
    });
  });
});

describe('starting a batch', () => {
  test('queues only the deposits of the banker\'s branch', async () => {
    expect(await startBatch(users.north, await upload())).toEqual({ queued: 4, alreadyHandled: 0 });
    expect((await attempts()).map((a) => a.deposit_id).sort()).toEqual(['D1001', 'D1002', 'D1004', 'D1009']);
  });

  test('a double click creates one attempt per deposit', async () => {
    const batchId = await upload();
    const results = await Promise.all([1, 2, 3].map(() => startBatch(users.north, batchId)));
    expect(results.reduce((sum, r) => sum + r.queued, 0)).toBe(4);
    expect(await attempts()).toHaveLength(4);
  });

  test('starting again after processing changes nothing', async () => {
    const batchId = await processedSample();
    const before = await statuses();
    expect(await startBatch(users.north, batchId)).toEqual({ queued: 0, alreadyHandled: 4 });
    await drainQueue();
    expect(await statuses()).toEqual(before);
  });

  test('a missing batch is not found', async () => {
    await expect(startBatch(users.north, 999)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('the worker', () => {
  test('gives every deposit of the supplied file its expected result', async () => {
    await processedSample();
    expect(await statuses()).toEqual({
      D1001: 'COMPLETED', D1002: 'REVIEW_REQUIRED', D1003: 'COMPLETED', D1004: 'REVIEW_REQUIRED',
      D1007: 'COMPLETED', D1008: 'COMPLETED', D1009: 'FAILED',
    });
    expect((await attempts('D1009'))[0].reason_code).toBe('SIMULATED_CORE_TIMEOUT');
    expect((await attempts('D1002'))[0]).toMatchObject({ policy_document: 'DEP-POLICY', policy_version: 3, policy_section: 2 });
  });

  test('a claimed deposit is PROCESSING', async () => {
    await startBatch(users.north, await upload());
    const job = await claimAttempt();
    expect((await statuses())[job!.depositId]).toBe('PROCESSING');
  });

  test('two workers never take the same attempt', async () => {
    await startBatch(users.north, await upload());
    const jobs = await Promise.all([1, 2, 3, 4, 5].map(() => claimAttempt()));
    const ids = jobs.filter((j) => j !== null).map((j) => j.attemptId);
    expect(ids).toHaveLength(new Set(ids).size);
    expect(ids.length).toBeGreaterThan(1);
  });

  test('delivering the same attempt again, later or at once, has no effect', async () => {
    await startBatch(users.north, await upload());
    const job = (await claimAttempt())!;
    const results = await Promise.all([runAttempt(job.attemptId), runAttempt(job.attemptId)]);
    expect(results.sort()).toEqual(['already_done', 'finished']);
    expect(await runAttempt(job.attemptId)).toBe('already_done');
    expect(await events(job.depositId)).toHaveLength(3); // accepted, processing, result
  });

  test('an attempt abandoned by a crashed worker is picked up again as the same attempt', async () => {
    await startBatch(users.south, await upload());
    const job = (await claimAttempt())!;
    await pool.query(`update processing_attempts set lease_until = now() - interval '1 second' where id = $1`, [job.attemptId]);
    expect(await claimAttempt()).toEqual(job);
    await runAttempt(job.attemptId);
    expect(await attempts(job.depositId)).toHaveLength(1);
    expect((await events(job.depositId)).map((e) => e.to_status)).toEqual(['PENDING', 'PROCESSING', 'COMPLETED']);
  });

  test('with no rule in force the attempt fails instead of guessing', async () => {
    await startBatch(users.north, await upload());
    await pool.query(`update policy_documents set valid_from = '2999-01-01' where version = 3`);
    try {
      const job = (await claimAttempt())!;
      await runAttempt(job.attemptId);
      expect((await attempts(job.depositId))[0]).toMatchObject({ result: 'FAILED', reason_code: 'PROCESSING_ERROR' });
    } finally {
      await pool.query(`update policy_documents set valid_from = '2026-07-01' where version = 3`);
    }
  });
});

describe('retry', () => {
  beforeEach(processedSample);

  test('creates a second attempt that succeeds and keeps the first', async () => {
    expect(await retryDeposit(users.north, 'D1009', 1)).toEqual({ queued: 1 });
    await drainQueue();
    expect((await attempts('D1009')).map((a) => [a.attempt_no, a.result])).toEqual([[1, 'FAILED'], [2, 'COMPLETED']]);
    expect((await statuses()).D1009).toBe('COMPLETED');
  });

  test('a double click, or a late second click, adds only one attempt', async () => {
    const results = await Promise.all([1, 2, 3].map(() => retryDeposit(users.north, 'D1009', 1)));
    expect(results.map((r) => r.queued).sort()).toEqual([0, 0, 1]);
    await drainQueue();
    expect(await retryDeposit(users.north, 'D1009', 1)).toEqual({ queued: 0 });
    expect(await attempts('D1009')).toHaveLength(2);
  });

  test('is refused for a deposit that did not fail', async () => {
    await expect(retryDeposit(users.north, 'D1001', 1)).rejects.toMatchObject({ statusCode: 409 });
    await expect(retryDeposit(users.north, 'D1002', 1)).rejects.toMatchObject({ statusCode: 409 });
  });

  test('looks like a missing deposit to another branch', async () => {
    await expect(retryDeposit(users.south, 'D1009', 1)).rejects.toMatchObject({ statusCode: 404 });
  });

  test('leaves a complete audit trail', async () => {
    await retryDeposit(users.north, 'D1009', 1);
    await drainQueue();
    const trail = await events('D1009');
    expect(trail.map((e) => [e.from_status, e.to_status])).toEqual([
      [null, 'PENDING'], ['PENDING', 'PROCESSING'], ['PROCESSING', 'FAILED'], ['FAILED', 'PROCESSING'], ['PROCESSING', 'COMPLETED'],
    ]);
    expect(trail.every((e) => e.user_id && e.batch_id && e.created_at && e.result)).toBe(true);
    const [first, second] = (await attempts('D1009')).map((a) => a.id);
    expect(trail.map((e) => e.attempt_id)).toEqual([null, first, first, second, second]);
  });
});
