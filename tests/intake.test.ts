import ExcelJS from 'exceljs';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/server/app';
import { pool } from '../src/server/db';
import { getBatchRows, ingestWorkbook, listBatches } from '../src/server/intake/intake';
import { loginAs, resetDb, SAMPLE, users } from './helpers';

beforeEach(resetDb);

const HEADER = ['deposit_id', 'customer_id', 'branch_id', 'amount', 'currency', 'received_date'];
const DAY = new Date('2026-11-23T00:00:00Z');

async function workbook(rows: unknown[][], opts: { sheet?: string; header?: string[]; emptyRows?: number } = {}) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(opts.sheet ?? 'Deposits');
  ws.addRow(opts.header ?? HEADER);
  rows.forEach((r) => ws.addRow(r));
  for (let i = 0; i < (opts.emptyRows ?? 0); i++) ws.getCell(rows.length + 2 + i, 1).font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const row = (over: Partial<Record<string, unknown>> = {}) => {
  const r: Record<string, unknown> = {
    deposit_id: 'X1', customer_id: 'C1', branch_id: 'NORTH', amount: 100, currency: 'ILS', received_date: DAY, ...over,
  };
  return HEADER.map((h) => r[h]);
};
const depositCount = async () => (await pool.query('select count(*)::int as n from deposits')).rows[0].n;

describe('the supplied file', () => {
  test('gives 7 accepted, 1 duplicate, 1 conflict and 4 invalid rows', async () => {
    const batch = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    expect(batch.counts).toEqual({ ACCEPTED: 7, DUPLICATE: 1, CONFLICT: 1, INVALID: 4 });
    expect(batch.statusCounts.PENDING).toBe(7);
  });

  // The file embedded in the brief, byte for byte. Its XML names every element with an "x:" prefix.
  test('the original file from the brief is read like the copy saved by Excel', async () => {
    const original = readFileSync('tests/fixtures/deposits-from-brief.xlsx');
    const batch = await ingestWorkbook(users.ops, 'deposits.xlsx', original);
    const rows = await getBatchRows(users.ops, batch.id);
    await resetDb();
    const copy = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    expect(batch.counts).toEqual({ ACCEPTED: 7, DUPLICATE: 1, CONFLICT: 1, INVALID: 4 });
    expect(rows).toEqual(await getBatchRows(users.ops, copy.id));
  });

  test('reports the row number and a reason that names the field', async () => {
    const batch = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    const problems = (await getBatchRows(users.ops, batch.id)).filter((r) => r.outcome !== 'ACCEPTED');
    expect(problems.map((r) => [r.rowNumber, r.outcome])).toEqual([
      [6, 'INVALID'], [7, 'INVALID'], [8, 'DUPLICATE'], [9, 'CONFLICT'], [13, 'INVALID'], [14, 'INVALID'],
    ]);
    const reason = (n: number) => problems.find((r) => r.rowNumber === n)!.reason;
    expect(reason(6)).toContain('amount');
    expect(reason(7)).toContain('currency');
    expect(reason(13)).toContain('deposit_id');
    expect(reason(14)).toContain('received_date');
  });

  test('keeps exact amounts, the original of a conflict, and the calendar date', async () => {
    await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    const { rows } = await pool.query('select deposit_id, amount, received_date, status from deposits order by 1');
    const byId = Object.fromEntries(rows.map((r) => [r.deposit_id, r]));
    expect(byId.D1003.amount).toBe('1200.00');
    expect(byId.D1007.amount).toBe('49999.99');
    expect(byId.D1002.received_date).toBe('2026-11-23');
    expect(rows.every((r) => r.status === 'PENDING')).toBe(true);
  });

  test('starts the history of every deposit', async () => {
    const batch = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    const { rows } = await pool.query('select * from deposit_events');
    expect(rows).toHaveLength(7);
    expect(rows[0]).toMatchObject({ batch_id: batch.id, user_id: 'ops', from_status: null, to_status: 'PENDING' });
  });

  test('uploading it again adds no deposits', async () => {
    await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    const second = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    expect(second.counts).toEqual({ ACCEPTED: 0, DUPLICATE: 8, CONFLICT: 1, INVALID: 4 });
    expect(await depositCount()).toBe(7);
  });

  test('two simultaneous uploads still give 7 deposits', async () => {
    await Promise.all([1, 2].map(() => ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE)));
    expect(await depositCount()).toBe(7);
  });
});

describe('row rules', () => {
  test.each([
    ['three decimals', { amount: 10.005 }, 'amount'],
    ['zero', { amount: 0 }, 'amount'],
    ['amount as text', { amount: '100' }, 'amount'],
    ['amount too large', { amount: 1e13 }, 'amount'],
    ['date as text', { received_date: '2026-11-23' }, 'received_date'],
    ['date as plain number', { received_date: 46349 }, 'received_date'],
    ['mistyped date far in the future', { received_date: new Date(Date.UTC(57000, 0, 1)) }, 'received_date'],
    ['zero formatted as a date', { received_date: new Date(Date.UTC(1899, 11, 30)) }, 'received_date'],
    ['blank customer', { customer_id: '   ' }, 'customer_id'],
    ['numeric ID', { deposit_id: 1001 }, 'deposit_id'],
    ['unknown branch', { branch_id: 'EAST' }, 'branch_id'],
    ['ID longer than 64 characters', { deposit_id: 'L'.repeat(65) }, 'deposit_id'],
  ])('%s is invalid', async (_name, over, field) => {
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row(over)]));
    const [only] = await getBatchRows(users.ops, batch.id);
    expect(only).toMatchObject({ rowNumber: 2, outcome: 'INVALID' });
    expect(only!.reason).toContain(field);
  });

  // Direction marks and zero-width spaces are common in Hebrew text pasted into Excel.
  test('invisible characters do not make a second deposit of the same ID', async () => {
    const data = await workbook([row(), row({ deposit_id: '\u200fX1\u200b', customer_id: 'C1\u200e' })]);
    const batch = await ingestWorkbook(users.ops, 'x.xlsx', data);
    expect(batch.counts).toMatchObject({ ACCEPTED: 1, DUPLICATE: 1 });
    expect(await depositCount()).toBe(1);
  });

  test('a row of formulas with no saved value is reported, not skipped', async () => {
    const broken = Array.from({ length: 6 }, () => ({ formula: 'NA()' }));
    const batch = await ingestWorkbook(users.ops, 'x.xlsx', await workbook([row(), broken]));
    expect(batch.counts).toMatchObject({ ACCEPTED: 1, INVALID: 1 });
  });

  // One merged amount would otherwise be copied into every row it covers.
  test('rows that share a merged cell are refused, and say why', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await workbook([row(), row({ deposit_id: 'X2' }), row({ deposit_id: 'X3' })])) as any);
    wb.getWorksheet('Deposits')!.mergeCells('D2:D3');
    const batch = await ingestWorkbook(users.ops, 'x.xlsx', Buffer.from(await wb.xlsx.writeBuffer()));
    expect(batch.counts).toMatchObject({ ACCEPTED: 1, INVALID: 2 });
    const rows = await getBatchRows(users.ops, batch.id);
    expect(rows[0]!.reason).toContain('amount: תא ממוזג');
    expect(rows[1]!.reason).toContain('amount: תא ממוזג');
  });

  test('every problem in a row is reported', async () => {
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row({ amount: -1, currency: 'EUR' })]));
    const [only] = await getBatchRows(users.ops, batch.id);
    expect(only!.reason).toMatch(/amount.*currency/);
  });

  test('an invalid row does not claim its ID', async () => {
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row({ amount: -1 }), row()]));
    expect((await getBatchRows(users.ops, batch.id)).map((r) => r.outcome)).toEqual(['INVALID', 'ACCEPTED']);
  });

  test('a formula is judged by its result', async () => {
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row({ amount: { formula: '50+50', result: 100 } })]));
    expect(batch.counts.ACCEPTED).toBe(1);
  });

  test('a formula result is read as Excel shows it, without binary rounding noise', async () => {
    await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row({ amount: { formula: '0.1+0.2', result: 0.1 + 0.2 } })]));
    expect((await pool.query('select amount from deposits')).rows).toEqual([{ amount: '0.30' }]);
  });

  test('formatted but empty rows are skipped', async () => {
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row()], { emptyRows: 5 }));
    expect(await getBatchRows(users.ops, batch.id)).toHaveLength(1);
  });
});

describe('identifier length and file structure', () => {
  test('an ID of 64 characters is accepted and its details open, in Hebrew too', async () => {
    const app = buildApp();
    const cookie = await loginAs(app, 'north');
    for (const id of ['L'.repeat(64), 'א'.repeat(64)]) {
      const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row({ deposit_id: id })]));
      expect(batch.counts.ACCEPTED).toBe(1);
      const res = await app.inject({ url: `/api/deposits/${encodeURIComponent(id)}`, headers: { cookie } });
      expect(res.statusCode).toBe(200);
    }
  });

  test('a very long ID rejects its row only, and is not echoed in full', async () => {
    const long = randomBytes(3000).toString('hex');
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row({ deposit_id: long }), row()]));
    const rows = await getBatchRows(users.ops, batch.id);
    expect(rows.map((r) => r.outcome)).toEqual(['INVALID', 'ACCEPTED']);
    expect(rows[0]!.depositId!.length).toBeLessThanOrEqual(65);
  });

  test.each([
    ['the same column twice', () => workbook([[...row(), 999]], { header: [...HEADER, 'amount'] }), 'amount'],
    ['a header with no rows', () => workbook([]), 'אין שורות נתונים'],
    ['only blank rows', () => workbook([], { emptyRows: 3 }), 'אין שורות נתונים'],
  ])('%s is refused and leaves no batch', async (_name, build, message) => {
    await expect(ingestWorkbook(users.ops, 'f.xlsx', await build())).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining(message),
    });
    expect((await pool.query('select 1 from batches')).rowCount).toBe(0);
  });
});

describe('visibility', () => {
  test('a banker sees only rows of their branch', async () => {
    const batch = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    const rows = await getBatchRows(users.north, batch.id);
    expect(rows.map((r) => r.rowNumber)).toEqual([2, 3, 5, 6, 7, 8, 12, 13]);
    const [summary] = await listBatches(users.north);
    expect(summary!.counts).toEqual({ ACCEPTED: 4, DUPLICATE: 1, CONFLICT: 0, INVALID: 3 });
    expect(summary!.statusCounts.PENDING).toBe(4);
  });

  test('rows without a known branch are visible to operations only', async () => {
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row(), row({ deposit_id: 'X2', branch_id: 'EAST' })]));
    expect(await getBatchRows(users.ops, batch.id)).toHaveLength(2);
    expect(await getBatchRows(users.north, batch.id)).toHaveLength(1);
  });

  test('a batch without rows of the branch looks like a missing batch', async () => {
    const batch = await ingestWorkbook(users.ops, 'f.xlsx', await workbook([row()]));
    expect(await listBatches(users.south)).toEqual([]);
    await expect(getBatchRows(users.south, batch.id)).rejects.toMatchObject({ statusCode: 404 });
  });

  test('a conflict reason never shows the stored or new amount', async () => {
    const batch = await ingestWorkbook(users.ops, 'deposits.xlsx', SAMPLE);
    const reason = (await getBatchRows(users.south, batch.id)).find((r) => r.rowNumber === 9)!.reason!;
    expect(reason).toContain('amount');
    expect(reason).not.toMatch(/1200|1250/);
  });
});

describe('upload route', () => {
  const app = buildApp();
  const upload = async (userId: string, data: Buffer) => {
    const head = '--b\r\nContent-Disposition: form-data; name="file"; filename="f.xlsx"\r\nContent-Type: application/octet-stream\r\n\r\n';
    return app.inject({
      method: 'POST',
      url: '/api/batches',
      headers: { cookie: await loginAs(app, userId), 'content-type': 'multipart/form-data; boundary=b' },
      payload: Buffer.concat([Buffer.from(head), data, Buffer.from('\r\n--b--\r\n')]),
    });
  };

  test('operations can upload and read the result', async () => {
    const res = await upload('ops', SAMPLE);
    expect(res.statusCode).toBe(200);
    const details = await app.inject({ url: `/api/batches/${res.json().id}`, headers: { cookie: await loginAs(app, 'ops') } });
    expect(details.json().rows).toHaveLength(13);
    expect(details.json().batch.counts.ACCEPTED).toBe(7);
  });

  test.each(['north', 'manager'])('%s cannot upload', async (userId) => {
    expect((await upload(userId, SAMPLE)).statusCode).toBe(403);
    expect(await depositCount()).toBe(0);
  });

  test('unusable files are refused and leave no batch', async () => {
    const files = [
      Buffer.from('just text'),
      await workbook([row()], { sheet: 'Other' }),
      await workbook([row()], { header: HEADER.map((h) => (h === 'amount' ? 'sum' : h)) }),
    ];
    for (const file of files) {
      const res = await upload('ops', file);
      expect(res.statusCode).toBe(400);
      expect(res.json().message).toMatch(/[א-ת]/);
    }
    expect((await pool.query('select 1 from batches')).rowCount).toBe(0);
  });
});
