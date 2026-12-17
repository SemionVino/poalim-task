// npm run preview:rule -- 30000   Shows which stored deposits a different threshold would decide differently.
import { pool } from '../src/server/db';
import { bankToday, getRuleInForce } from '../src/server/policies/policies';
import { previewRule } from '../src/server/processing/preview';

try {
  const rule = await getRuleInForce(bankToday());
  const { rows } = await pool.query(
    `select deposit_id as "depositId", amount, currency, status from deposits order by deposit_id`,
  );
  const threshold = process.argv[2] ?? '';
  const preview = previewRule(rows, rule, threshold);
  console.log(`Current rule: ${rule.currency} ${rule.threshold} (DEP-POLICY v${rule.version}). Proposed: ${threshold}.`);
  console.log(`${preview.total} deposits. Manual review: ${preview.nowReview} now, ${preview.thenReview} with the proposal.`);
  if (preview.changed.length > 0) console.table(preview.changed);
  console.log('Nothing was changed.');
} catch (err) {
  console.error(`${(err as Error).message}\nUsage: npm run preview:rule -- 30000`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
