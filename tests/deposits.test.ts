import { beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/server/app';
import { ingestWorkbook } from '../src/server/intake/intake';
import type { DepositDetails, DepositListItem } from '../src/shared/types';
import { drainQueue, loginAs, processedSample, resetDb, SAMPLE, users } from './helpers';

const app = buildApp();
beforeEach(resetDb);

const get = async (userId: string, url: string) => app.inject({ url, headers: { cookie: await loginAs(app, userId) } });
const post = async (userId: string, url: string, payload: object = {}) =>
  app.inject({ method: 'POST', url, payload, headers: { cookie: await loginAs(app, userId) } });
const ids = (body: DepositListItem[]) => body.map((d) => d.depositId);

describe('reading', () => {
  beforeEach(processedSample);

  test('each user sees the deposits of their branches', async () => {
    expect(ids((await get('north', '/api/deposits')).json())).toEqual(['D1001', 'D1002', 'D1004', 'D1009']);
    expect(ids((await get('south', '/api/deposits')).json())).toEqual(['D1003', 'D1007', 'D1008']);
    expect((await get('manager', '/api/deposits')).json()).toHaveLength(7);
    expect((await get('ops', '/api/deposits')).statusCode).toBe(403);
  });

  test('a branch sent by the browser is ignored', async () => {
    expect(ids((await get('north', '/api/deposits?branch=SOUTH&branchId=SOUTH')).json())).not.toContain('D1003');
  });

  test('another branch\'s deposit looks exactly like a missing one', async () => {
    const other = await get('north', '/api/deposits/D1003');
    const missing = await get('north', '/api/deposits/D9999');
    expect([other.statusCode, other.body]).toEqual([404, missing.body]);
  });

  test('filters by status, ID and batch', async () => {
    expect(ids((await get('north', '/api/deposits?status=REVIEW_REQUIRED')).json())).toEqual(['D1002', 'D1004']);
    expect(ids((await get('north', '/api/deposits?q=%20d1002%20')).json())).toEqual(['D1002']);
    expect(ids((await get('north', '/api/deposits?q=%25')).json())).toEqual([]);
    expect(ids((await get('north', '/api/deposits?batchId=999')).json())).toEqual([]);
    expect((await get('north', '/api/deposits?status=LOST')).statusCode).toBe(400);
  });

  test('details show exact values, the decision with its rule, and the history', async () => {
    const d: DepositDetails = (await get('north', '/api/deposits/d1002')).json();
    expect(d).toMatchObject({
      depositId: 'D1002', amount: '50000.00', receivedDate: '2026-11-23', status: 'REVIEW_REQUIRED', queued: false,
      decision: { reasonCode: 'AT_OR_ABOVE_THRESHOLD', policy: { documentId: 'DEP-POLICY', version: 3, section: 2 } },
    });
    expect(d.events.map((e) => e.toStatus)).toEqual(['PENDING', 'PROCESSING', 'REVIEW_REQUIRED']);
    expect(d.events[1]).toMatchObject({ attemptNo: 1, userName: expect.stringContaining('נועה') });
    expect(d.attempts).toHaveLength(1);
  });
});

describe('processing', () => {
  test('with no worker running, deposits wait in the queue and a second click adds nothing', async () => {
    const batch = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    expect((await post('north', `/api/batches/${batch.id}/start`)).json()).toEqual({ queued: 4, alreadyHandled: 0 });
    const waiting: DepositListItem[] = (await get('north', '/api/deposits')).json();
    expect(waiting.every((d) => d.status === 'PENDING' && d.queued)).toBe(true);
    expect((await post('north', `/api/batches/${batch.id}/start`)).json().queued).toBe(0);
    const openAttempts = async (userId: string) => (await get(userId, '/api/batches')).json()[0].openAttempts;
    expect([await openAttempts('north'), await openAttempts('south')]).toEqual([4, 0]);
    await drainQueue();
    expect(await openAttempts('north')).toBe(0);
  });

  test.each(['manager', 'ops'])('%s cannot start or retry', async (userId) => {
    const batchId = await processedSample();
    expect((await post(userId, `/api/batches/${batchId}/start`)).statusCode).toBe(403);
    expect((await post(userId, '/api/deposits/D1009/retry', { afterAttempt: 1 })).statusCode).toBe(403);
  });

  test('a banker retries a failed deposit of their branch only', async () => {
    await processedSample();
    expect((await post('south', '/api/deposits/D1009/retry', { afterAttempt: 1 })).statusCode).toBe(404);
    expect((await post('north', '/api/deposits/D1001/retry', { afterAttempt: 1 })).statusCode).toBe(409);
    expect((await post('north', '/api/deposits/D1009/retry', {})).statusCode).toBe(400);
    expect((await post('north', '/api/deposits/D1009/retry', { afterAttempt: 1 })).json()).toEqual({ queued: 1 });
    expect((await get('north', '/api/deposits/D1009')).json()).toMatchObject({ status: 'FAILED', queued: true });
    await drainQueue();
    expect((await get('north', '/api/deposits/D1009')).json().status).toBe('COMPLETED');
  });
});
