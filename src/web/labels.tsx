import type { DepositStatus, PolicyRef, Role, RowOutcome } from '../shared/types';

export const ROLE: Record<Role, string> = { banker: 'בנקאי/ת', ops: 'תפעול', manager: 'ניהול' };
export const STATUS: Record<DepositStatus, string> = {
  PENDING: 'ממתינה',
  PROCESSING: 'בעיבוד',
  COMPLETED: 'הושלמה',
  REVIEW_REQUIRED: 'נדרשת בדיקה',
  FAILED: 'נכשלה',
};
export const OUTCOME: Record<RowOutcome, string> = {
  ACCEPTED: 'נקלטה',
  DUPLICATE: 'כפילות',
  CONFLICT: 'התנגשות',
  INVALID: 'לא תקינה',
};

export const refText = (ref: PolicyRef): string => `${ref.documentId} v${ref.version} §${ref.section}`;

/** Adds thousands separators to the exact text. The amount never becomes a floating-point number. */
export function money(amount: string): string {
  const [whole, fraction] = amount.split('.');
  return `${whole!.replace(/\B(?=(\d{3})+$)/g, ',')}.${fraction}`;
}
export const day = (iso: string): string => iso.split('-').reverse().join('.');
export const moment = (iso: string): string => new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'medium' });

export function StatusBadge({ status, queued }: { status: DepositStatus; queued?: boolean }) {
  return (
    <span className="badges">
      <span className={`badge ${status.toLowerCase()}`}>{STATUS[status]}</span>
      {queued && <span className="badge queued">בתור לעיבוד</span>}
    </span>
  );
}
