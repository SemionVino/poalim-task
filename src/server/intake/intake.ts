// Turns an Excel file into a batch: every row gets an outcome, and valid new rows become deposits.
import ExcelJS from 'exceljs';
import type { PoolClient } from 'pg';
import {
  DEPOSIT_STATUSES,
  ROW_OUTCOMES,
  type BatchRow,
  type BatchSummary,
  type RowOutcome,
  type User,
} from '../../shared/types';
import { pool, withTransaction } from '../db';
import { BadRequestError, NotFoundError } from '../errors';
import { withoutNamespacePrefix } from './namespaces';
import { COLUMNS, validateRow, type Column, type NewDeposit, type RawCells } from './validate';

const SHEET = 'Deposits';
const INTAKE_LOCK = 1;

/** The plain value behind a formula, rich text or link cell. */
function plainValue(value: ExcelJS.CellValue): unknown {
  if (value === null || typeof value !== 'object' || value instanceof Date) return value;
  if ('richText' in value) return value.richText.map((part) => part.text).join('');
  if ('text' in value) return value.text;
  if ('result' in value) return value.result;
  return null;
}

async function readRows(data: Buffer): Promise<{ rowNumber: number; cells: RawCells; merged: Column[] }[]> {
  const workbook = new ExcelJS.Workbook();
  try {
    const readable = await withoutNamespacePrefix(data);
    // ExcelJS declares its own Buffer type, which differs from Node's.
    await workbook.xlsx.load(readable as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  } catch {
    throw new BadRequestError('לא ניתן לקרוא את הקובץ. יש להעלות קובץ Excel מסוג xlsx.');
  }
  const sheet = workbook.getWorksheet(SHEET);
  if (!sheet) throw new BadRequestError(`בקובץ חסר הגיליון ${SHEET}.`);

  const position = new Map<string, number>();
  const repeated = new Set<string>();
  sheet.getRow(1).eachCell((cell, column) => {
    const title = String(plainValue(cell.value)).trim();
    if (position.has(title) && (COLUMNS as readonly string[]).includes(title)) repeated.add(title);
    position.set(title, column);
  });
  const missing = COLUMNS.filter((column) => !position.has(column));
  if (missing.length > 0) throw new BadRequestError(`בגיליון חסרות העמודות: ${missing.join(', ')}.`);
  // Choosing one of them silently could store the wrong value.
  if (repeated.size > 0) throw new BadRequestError(`בגיליון יש עמודות שמופיעות יותר מפעם אחת: ${[...repeated].join(', ')}.`);

  const rows: { rowNumber: number; cells: RawCells; merged: Column[] }[] = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    const cells = Object.fromEntries(
      COLUMNS.map((column): [Column, unknown] => [column, plainValue(row.getCell(position.get(column)!).value)]),
    ) as RawCells;
    // Judged by what the file holds: a formula or an error with no readable value is content, and must be reported.
    const empty = COLUMNS.every((column) => {
      const v = row.getCell(position.get(column)!).value;
      return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
    });
    const merged = COLUMNS.filter((column) => row.getCell(position.get(column)!).isMerged);
    if (!empty) rows.push({ rowNumber, cells, merged });
  }
  if (rows.length === 0) throw new BadRequestError('בגיליון אין שורות נתונים.');
  return rows;
}

/** Inserts the deposit, or explains why the existing record with the same ID stays as it is. */
async function storeDeposit(
  db: PoolClient,
  batchId: number,
  user: User,
  d: NewDeposit,
): Promise<{ outcome: RowOutcome; reason: string | null }> {
  const inserted = await db.query(
    `insert into deposits (deposit_id, batch_id, customer_id, branch_id, amount, currency, received_date)
     values ($1, $2, $3, $4, $5, $6, $7) on conflict (deposit_id) do nothing`,
    [d.depositId, batchId, d.customerId, d.branchId, d.amount, d.currency, d.receivedDate],
  );
  if (inserted.rowCount === 1) {
    await db.query(
      `insert into deposit_events (deposit_id, batch_id, user_id, from_status, to_status, result)
       values ($1, $2, $3, null, 'PENDING', 'ACCEPTED')`,
      [d.depositId, batchId, user.id],
    );
    return { outcome: 'ACCEPTED', reason: null };
  }
  // Compared by the database in the column types, so 12500 and 12500.00 are equal.
  const { rows } = await db.query<Record<string, boolean>>(
    `select customer_id = $2 as customer_id, branch_id = $3 as branch_id, amount = $4::numeric as amount,
            currency = $5 as currency, received_date = $6::date as received_date
     from deposits where deposit_id = $1`,
    [d.depositId, d.customerId, d.branchId, d.amount, d.currency, d.receivedDate],
  );
  const different = Object.entries(rows[0]!).filter(([, same]) => !same).map(([column]) => column);
  return different.length === 0
    ? { outcome: 'DUPLICATE', reason: 'שורה זהה להפקדה שכבר נקלטה. הרשומה המקורית נשמרה.' }
    : { outcome: 'CONFLICT', reason: `המזהה כבר קיים עם ערכים שונים בשדות: ${different.join(', ')}. הרשומה המקורית נשמרה.` };
}

export async function ingestWorkbook(user: User, fileName: string, data: Buffer): Promise<BatchSummary> {
  const rows = await readRows(data);
  const batchId = await withTransaction(async (db) => {
    // One intake at a time. Two files holding the same IDs in a different order could otherwise deadlock.
    await db.query('select pg_advisory_xact_lock($1)', [INTAKE_LOCK]);
    const batch = await db.query('insert into batches (file_name, uploaded_by) values ($1, $2) returning id', [fileName, user.id]);
    const id: number = batch.rows[0].id;
    for (const { rowNumber, cells, merged } of rows) {
      // Validation comes first, so that an invalid row never claims an ID.
      const checked = validateRow(cells);
      // A merged cell shows one value for several rows, so none of them can be trusted.
      const reasons = [
        ...merged.map((column) => `${column}: תא ממוזג. יש לבטל את המיזוג ולמלא ערך בכל שורה`),
        ...(checked.ok ? [] : checked.reasons),
      ];
      const { outcome, reason } = checked.ok && merged.length === 0
        ? await storeDeposit(db, id, user, checked.deposit)
        : { outcome: 'INVALID' as const, reason: reasons.join('; ') };
      await db.query(
        `insert into batch_rows (batch_id, row_number, deposit_id, branch_id, outcome, reason)
         values ($1, $2, $3, $4, $5, $6)`,
        [id, rowNumber, checked.depositId, checked.branchId, outcome, reason],
      );
    }
    return id;
  });
  return getBatch(user, batchId);
}

// Operations sees every row. Everyone else sees only rows of their branches.
const VISIBLE_ROW = `($1 = 'ops' or r.branch_id = any($2::text[]))`;

async function queryBatches(user: User, batchId: number | null): Promise<BatchSummary[]> {
  const { rows } = await pool.query(
    `select b.id, b.file_name, b.created_at,
       (select coalesce(jsonb_object_agg(outcome, n), '{}') from
         (select r.outcome, count(*)::int as n from batch_rows r where r.batch_id = b.id and ${VISIBLE_ROW} group by 1) c) as counts,
       (select coalesce(jsonb_object_agg(status, n), '{}') from
         (select d.status, count(*)::int as n from deposits d
          where d.batch_id = b.id and d.branch_id = any($2::text[]) group by 1) s) as status_counts,
       (select count(*)::int from processing_attempts a join deposits d using (deposit_id)
        where d.batch_id = b.id and d.branch_id = any($2::text[]) and a.state <> 'DONE') as open_attempts
     from batches b
     where ($3::bigint is null or b.id = $3)
       and ($1 = 'ops' or exists (select 1 from batch_rows r where r.batch_id = b.id and ${VISIBLE_ROW}))
     order by b.id desc`,
    [user.role, user.branches, batchId],
  );
  const complete = <K extends string>(keys: readonly K[], counts: Partial<Record<K, number>>) =>
    Object.fromEntries(keys.map((key) => [key, counts[key] ?? 0])) as Record<K, number>;
  return rows.map((b) => ({
    id: b.id,
    fileName: b.file_name,
    createdAt: b.created_at.toISOString(),
    counts: complete(ROW_OUTCOMES, b.counts),
    statusCounts: complete(DEPOSIT_STATUSES, b.status_counts),
    openAttempts: b.open_attempts,
  }));
}

export const listBatches = (user: User): Promise<BatchSummary[]> => queryBatches(user, null);

export async function getBatch(user: User, batchId: number): Promise<BatchSummary> {
  const [batch] = await queryBatches(user, batchId);
  if (!batch) throw new NotFoundError();
  return batch;
}

export async function getBatchRows(user: User, batchId: number): Promise<BatchRow[]> {
  await getBatch(user, batchId);
  const { rows } = await pool.query<BatchRow>(
    `select r.row_number as "rowNumber", r.deposit_id as "depositId", r.branch_id as "branchId", r.outcome, r.reason
     from batch_rows r where r.batch_id = $3 and ${VISIBLE_ROW} order by r.row_number`,
    [user.role, user.branches, batchId],
  );
  return rows;
}
