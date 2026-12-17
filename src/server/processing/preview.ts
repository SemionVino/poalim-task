// "What would change if the threshold were different?" Uses the real decision, and writes nothing.
import type { PolicyRule } from '../policies/policies';
import { decide } from './decide';

interface Candidate {
  depositId: string;
  amount: string;
  currency: string;
  status: string;
}

export function previewRule(deposits: Candidate[], current: PolicyRule, threshold: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(threshold) || Number(threshold) === 0) {
    throw new Error(`The threshold must be a positive number such as 30000 or 30000.50, not "${threshold}"`);
  }
  const proposed = { ...current, threshold };
  const outcomes = deposits.map(({ depositId, amount, currency, status }) => ({
    depositId,
    amount,
    currency,
    status,
    now: decide({ amount, currency }, current).status,
    then: decide({ amount, currency }, proposed).status,
  }));
  return {
    total: outcomes.length,
    nowReview: outcomes.filter((o) => o.now === 'REVIEW_REQUIRED').length,
    thenReview: outcomes.filter((o) => o.then === 'REVIEW_REQUIRED').length,
    changed: outcomes.filter((o) => o.now !== o.then),
  };
}
