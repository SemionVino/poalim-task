import { BRANCHES, CURRENCIES, type Branch, type Currency } from '../../shared/types';

export const COLUMNS = ['deposit_id', 'customer_id', 'branch_id', 'amount', 'currency', 'received_date'] as const;
export type Column = (typeof COLUMNS)[number];
export type RawCells = Record<Column, unknown>;

export interface NewDeposit {
  depositId: string;
  customerId: string;
  branchId: Branch;
  amount: string;
  currency: Currency;
  receivedDate: string;
}

const asText = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);

const asOneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  allowed.find((item) => item === asText(value)) ?? null;

/** The cell must hold a real number. Excel keeps 15 significant digits, so anything beyond them is rounding noise. */
function asAmount(value: unknown): string | null {
  if (typeof value !== 'number') return null;
  const text = String(Number(value.toPrecision(15)));
  return /^\d{1,12}(\.\d{1,2})?$/.test(text) && value > 0 ? text : null;
}

/** ExcelJS returns a Date only for a number formatted as a date, which is what makes it a real Excel date. */
function asDate(value: unknown): string | null {
  if (!(value instanceof Date)) return null;
  // Excel dates run from 1900 to 9999. A mistyped number in a date cell can land far outside. NaN fails both checks.
  const year = value.getUTCFullYear();
  return year >= 1900 && year <= 9999 ? value.toISOString().slice(0, 10) : null;
}

/** The branch and ID are returned even for an invalid row, so the problem can be shown to the right people. */
export function validateRow(
  cells: RawCells,
): { depositId: string | null; branchId: Branch | null } & ({ ok: true; deposit: NewDeposit } | { ok: false; reasons: string[] }) {
  const depositId = asText(cells.deposit_id);
  const customerId = asText(cells.customer_id);
  const branchId = asOneOf(cells.branch_id, BRANCHES);
  const amount = asAmount(cells.amount);
  const currency = asOneOf(cells.currency, CURRENCIES);
  const receivedDate = asDate(cells.received_date);

  if (depositId && customerId && branchId && amount && currency && receivedDate) {
    return { ok: true, depositId, branchId, deposit: { depositId, customerId, branchId, amount, currency, receivedDate } };
  }
  const reasons: string[] = [];
  if (!depositId) reasons.push('deposit_id: חסר מזהה הפקדה, או שאינו טקסט');
  if (!customerId) reasons.push('customer_id: חסר מזהה לקוח, או שאינו טקסט');
  if (!branchId) reasons.push('branch_id: הסניף חייב להיות NORTH או SOUTH');
  if (!amount) reasons.push('amount: נדרש מספר חיובי עם עד שתי ספרות אחרי הנקודה');
  if (!currency) reasons.push('currency: המטבע חייב להיות ILS או USD');
  if (!receivedDate) reasons.push('received_date: חסר תאריך, או שאינו תאריך Excel תקין');
  return { ok: false, depositId, branchId, reasons };
}
