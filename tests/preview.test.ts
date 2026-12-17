import { describe, expect, test } from 'vitest';
import type { PolicyRule } from '../src/server/policies/policies';
import { previewRule } from '../src/server/processing/preview';

const current: PolicyRule = { documentId: 'DEP-POLICY', version: 3, section: 2, currency: 'ILS', threshold: '50000.00' };
const deposit = (depositId: string, amount: string, currency = 'ILS') => ({ depositId, amount, currency, status: 'COMPLETED' });
const deposits = [deposit('A', '29999.99'), deposit('B', '30000.00'), deposit('C', '60000.00'), deposit('D', '900000.00', 'USD')];

describe('previewing a rule change', () => {
  test('a lower threshold lists only the deposits whose outcome changes', () => {
    const preview = previewRule(deposits, current, '30000');
    expect(preview).toMatchObject({ total: 4, nowReview: 1, thenReview: 2 });
    expect(preview.changed).toEqual([
      { depositId: 'B', amount: '30000.00', currency: 'ILS', status: 'COMPLETED', now: 'COMPLETED', then: 'REVIEW_REQUIRED' },
    ]);
  });

  test('the same threshold changes nothing', () => {
    expect(previewRule(deposits, current, '50000').changed).toEqual([]);
  });

  test.each(['30,000', '-5', 'abc', '0', '0.00', '1.234', ''])('the threshold "%s" is refused', (threshold) => {
    expect(() => previewRule(deposits, current, threshold)).toThrow(/threshold/i);
  });
});
