// Builds Excel files full of edge cases into data/edge-cases/, with the expected outcome of every row.
// The rows that refer to D1001-D1003 assume data/deposits.xlsx was uploaded first.
import { randomBytes } from 'node:crypto';
import ExcelJS from 'exceljs';
import { writeFileSync } from 'node:fs';
import type { RowOutcome } from '../src/shared/types';

const FOLDER = 'data/edge-cases';
const day = (text: string) => new Date(`${text}T00:00:00Z`);
const D = day('2026-12-01');

type Row = [expected: RowOutcome | 'SKIPPED', what: string, id: unknown, customer: unknown, branch: unknown, amount: unknown, currency: unknown, date: unknown];
const ok = (what: string, id: unknown, over: Partial<{ customer: unknown; branch: unknown; amount: unknown; currency: unknown; date: unknown }> = {}, expected: Row[0] = 'ACCEPTED'): Row =>
  [expected, what, id, 'customer' in over ? over.customer : 'C900', 'branch' in over ? over.branch : 'NORTH',
    'amount' in over ? over.amount : 100, 'currency' in over ? over.currency : 'ILS', 'date' in over ? over.date : D];
const bad = (what: string, id: unknown, over: Parameters<typeof ok>[2]): Row => ok(what, id, over, 'INVALID');

const ROWS: Row[] = [
  // Threshold and amounts
  ok('just below the threshold', 'E01', { amount: 49999.99 }),
  ok('exactly the threshold', 'E02', { amount: 50000 }),
  ok('just above the threshold', 'E03', { amount: 50000.01 }),
  ok('large USD amount', 'E04', { amount: 1000000, currency: 'USD', branch: 'SOUTH' }),
  ok('smallest amount', 'E05', { amount: 0.01, branch: 'SOUTH' }),
  ok('largest amount the column holds', 'E06', { amount: 999999999999.99 }),
  ok('one decimal place', 'E07', { amount: 10.5 }),
  ok('formula with a result', 'E08', { amount: { formula: '100+200', result: 300 } }),
  ok('formula with binary noise', 'E09', { amount: { formula: '0.1+0.2', result: 0.30000000000000004 } }),
  bad('zero', 'E10', { amount: 0 }),
  bad('negative', 'E11', { amount: -10 }),
  bad('three decimal places', 'E12', { amount: 100.005 }),
  bad('below one agora', 'E13', { amount: 0.001 }),
  bad('too large', 'E14', { amount: 1234567890123 }),
  bad('number stored as text', 'E15', { amount: '1000' }),
  bad('text with a thousands separator', 'E16', { amount: '1,000' }),
  bad('boolean amount', 'E17', { amount: true }),
  bad('formula error', 'E18', { amount: { formula: '1/0', result: { error: '#DIV/0!' } } }),
  bad('formula without a saved result', 'E19', { amount: { formula: '1+1' } }),
  // Dates
  ok('leap day', 'E20', { date: day('2028-02-29') }),
  ok('date with a time', 'E21', { date: new Date('2026-12-01T23:59:00Z') }),
  ok('future date (no rule forbids it)', 'E22', { date: day('2031-01-01') }),
  bad('date as text', 'E23', { date: '2026-12-01' }),
  bad('plain number instead of a date', 'E24', { date: 46000 }),
  bad('empty date', 'E25', { date: null }),
  // Branch, currency
  ok('spaces around values are trimmed', '  E26  ', { branch: ' SOUTH ', currency: ' USD ' }),
  bad('lower-case branch', 'E27', { branch: 'north' }),
  bad('unknown branch', 'E28', { branch: 'CENTER' }),
  bad('missing branch', 'E29', { branch: null }),
  bad('lower-case currency', 'E30', { currency: 'ils' }),
  bad('unsupported currency', 'E31', { currency: 'EUR' }),
  bad('currency symbol', 'E32', { currency: '₪' }),
  // Identifiers
  bad('missing deposit ID', null, {}),
  bad('ID of spaces only', '   ', {}),
  bad('ID stored as a number', 1011, {}),
  bad('missing customer', 'E33', { customer: null }),
  bad('customer stored as a number', 'E34', { customer: 205 }),
  ok('Hebrew ID and customer', 'הפקדה-1', { customer: 'לקוח א' }),
  ok('SQL text in the ID', "E35'; drop table deposits;--"),
  ok('HTML text in the ID', '<img src=x onerror=alert(1)>'),
  ok('rich-text ID', { richText: [{ text: 'E3' }, { font: { bold: true }, text: '6' }] }),
  ok('hyperlink ID', { text: 'E37', hyperlink: 'https://example.com' }),
  ok('URL characters in the ID', 'A/B?c=1#d%e'),
  ok('ID of exactly 64 characters', 'L'.repeat(64)),
  bad('ID of 150 characters', 'M'.repeat(150), {}),
  // Everything wrong at once
  ['INVALID', 'every field wrong', 'E38', 5, 'X', -1, 'X', 'X'],
  // Duplicates and conflicts inside this file
  ok('first copy', 'E40', { amount: 500 }),
  ok('identical copy', 'E40', { amount: 500 }, 'DUPLICATE'),
  ok('same ID, other amount', 'E40', { amount: 501 }, 'CONFLICT'),
  ok('same ID, other branch', 'E40', { amount: 500, branch: 'SOUTH' }, 'CONFLICT'),
  bad('invalid row does not claim its ID', 'E41', { amount: -1 }),
  ok('the valid row after it is accepted', 'E41'),
  ok('IDs differing in case are different deposits', 'e41'),
  // Against the supplied file
  ok('copy of D1001 from the first file', 'D1001', { customer: 'C201', amount: 12500, date: day('2026-11-23') }, 'DUPLICATE'),
  ok('D1002 with another amount', 'D1002', { customer: 'C202', amount: 50001, date: day('2026-11-23') }, 'CONFLICT'),
  ok('SOUTH deposit D1003 claimed by NORTH', 'D1003', {}, 'CONFLICT'),
  // Empty row
  ['SKIPPED', 'completely empty row', null, null, null, null, null, null],
  ok('row after the empty one', 'E50', { branch: 'SOUTH' }),
];

async function save(name: string, header: string[], rows: unknown[][], sheetName = 'Deposits', firstSheet?: string): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  if (firstSheet) workbook.addWorksheet(firstSheet).addRow(['notes']);
  const sheet = workbook.addWorksheet(sheetName);
  sheet.addRow(header);
  for (const row of rows) sheet.addRow(row);
  await workbook.xlsx.writeFile(`${FOLDER}/${name}`);
}

const HEADER = ['deposit_id', 'customer_id', 'branch_id', 'amount', 'currency', 'received_date'];
const plain = (id: string) => [id, 'C900', 'NORTH', 100, 'ILS', D];

// The main file: columns in another order, one with spaces in its title, an extra column, and Deposits as the second sheet.
await save(
  'edge-rows.xlsx',
  ['branch_id', 'deposit_id', 'note', ' amount ', 'currency', 'customer_id', 'received_date'],
  ROWS.map(([, what, id, customer, branch, amount, currency, date]) =>
    // A completely empty row stays empty, note included.
    what === 'completely empty row' ? [] : [branch, id, what, amount, currency, customer, date]),
  'Deposits',
  'Read me',
);
writeFileSync(
  `${FOLDER}/expected.json`,
  JSON.stringify(ROWS.map(([expected, what], i) => ({ row: i + 2, expected, what })).filter((r) => r.expected !== 'SKIPPED'), null, 2),
);

// Files that should be refused, or that stress the upload.
await save('wrong-sheet-name.xlsx', HEADER, [plain('F1')], 'deposits');
await save('missing-column.xlsx', HEADER.slice(0, 5), [plain('F2').slice(0, 5)]);
await save('capitalised-headers.xlsx', HEADER.map((h) => h.toUpperCase()), [plain('F3')]);
await save('header-only.xlsx', HEADER, []);
await save('repeated-column.xlsx', [...HEADER, 'amount'], [[...plain('F4'), 999]]);
await save('very-long-id.xlsx', HEADER, [plain('F5'), plain(randomBytes(3000).toString('hex'))]);
await save('many-rows.xlsx', HEADER, Array.from({ length: 3000 }, (_, i) => plain(`BULK-${i + 1}`)));
await save('קובץ-בעברית.xlsx', HEADER, [plain('F6')]);
writeFileSync(`${FOLDER}/not-excel.xlsx`, 'this is plain text');
writeFileSync(`${FOLDER}/empty.xlsx`, '');
writeFileSync(`${FOLDER}/too-large.xlsx`, Buffer.alloc(6 * 1024 * 1024, 1));
console.log(`${ROWS.length} rows in edge-rows.xlsx, written to ${FOLDER}`);
