import { BRANCHES, CURRENCIES, type Branch, type Currency } from '../../shared/types';

export const COLUMNS = ['deposit_id', 'customer_id', 'branch_id', 'amount', 'currency', 'received_date'] as const;
export type Column = (typeof COLUMNS)[number];
export type RawCells = Record<Column, unknown>;

// Longer IDs cannot be indexed or addressed in a URL.
const MAX_ID_LENGTH = 64;

export interface NewDeposit {
  depositId: string;
  customerId: string;
  branchId: Branch;
  amount: string;
  currency: Currency;
  receivedDate: string;
}

/** Text without invisible characters (direction marks, zero-width spaces), which would make equal IDs differ. */
function asText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.replace(/\p{Cf}/gu, '').trim() || null;
}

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
  const rawId = asText(cells.deposit_id);
  const idTooLong = rawId !== null && rawId.length > MAX_ID_LENGTH;
  // Shortened for the error report only; such a row is never stored as a deposit.
  const depositId = idTooLong ? `${rawId.slice(0, MAX_ID_LENGTH)}…` : rawId;
  const customerId = asText(cells.customer_id);
  const branchId = asOneOf(cells.branch_id, BRANCHES);
  const amount = asAmount(cells.amount);
  const currency = asOneOf(cells.currency, CURRENCIES);
  const receivedDate = asDate(cells.received_date);

  if (depositId && !idTooLong && customerId && branchId && amount && currency && receivedDate) {
    return { ok: true, depositId, branchId, deposit: { depositId, customerId, branchId, amount, currency, receivedDate } };
  }
  const reasons: string[] = [];
  if (!depositId) reasons.push('deposit_id: חסר מזהה הפקדה, או שאינו טקסט');
  if (idTooLong) reasons.push(`deposit_id: מזהה ההפקדה ארוך מ־${MAX_ID_LENGTH} תווים`);
  if (!customerId) reasons.push('customer_id: חסר מזהה לקוח, או שאינו טקסט');
  if (!branchId) reasons.push('branch_id: הסניף חייב להיות NORTH או SOUTH');
  if (!amount) reasons.push('amount: נדרש מספר חיובי עם עד שתי ספרות אחרי הנקודה');
  if (!currency) reasons.push('currency: המטבע חייב להיות ILS או USD');
  if (!receivedDate) reasons.push('received_date: חסר תאריך, או שאינו תאריך Excel תקין');
  return { ok: false, depositId, branchId, reasons };
}
