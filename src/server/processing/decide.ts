import type { Decision, DepositStatus } from '../../shared/types';
import type { PolicyRule } from '../policies/policies';

/** "49999.99" becomes 4999999n. Whole units avoid floating-point comparison. */
function toMinorUnits(amount: string): bigint {
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole + fraction.padEnd(2, '0'));
}

/** The whole business decision, with no database or clock, so it is easy to test and to explain. */
export function decide(
  deposit: { amount: string; currency: string },
  rule: PolicyRule,
): Decision & { status: Extract<DepositStatus, 'COMPLETED' | 'REVIEW_REQUIRED'> } {
  const policy = { documentId: rule.documentId, version: rule.version, section: rule.section };
  if (deposit.currency !== rule.currency) {
    return {
      status: 'COMPLETED',
      reasonCode: 'CURRENCY_NOT_IN_RULE',
      reasonText: `הסף לבדיקה ידנית חל על ${rule.currency} בלבד, ולכן ההפקדה הושלמה ללא בדיקת סף.`,
      policy,
    };
  }
  const threshold = `${Number(rule.threshold).toLocaleString('en-US')} ${rule.currency}`;
  return toMinorUnits(deposit.amount) >= toMinorUnits(rule.threshold)
    ? {
        status: 'REVIEW_REQUIRED',
        reasonCode: 'AT_OR_ABOVE_THRESHOLD',
        reasonText: `הסכום שווה לסף של ${threshold} או גבוה ממנו, ולכן נדרשת בדיקה ידנית.`,
        policy,
      }
    : {
        status: 'COMPLETED',
        reasonCode: 'BELOW_THRESHOLD',
        reasonText: `הסכום נמוך מהסף של ${threshold} לבדיקה ידנית.`,
        policy,
      };
}
