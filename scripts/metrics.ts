// npm run metrics: the success metric, the processing numbers and the list of gaps.
import { pool } from '../src/server/db';
import { collectMetrics } from '../src/server/metrics';

const share = (part: number, whole: number) => (whole === 0 ? 'no data' : `${Math.round((100 * part) / whole)}% (${part}/${whole})`);

try {
  const m = await collectMetrics();
  console.log('Assistant');
  console.log(`  Rated answers marked helpful: ${share(m.helpful, m.rated)}   <- the success metric`);
  const rateable = (m.byOutcome.answered ?? 0) + (m.byOutcome.not_available ?? 0);
  console.log(`  Answers that were rated:      ${share(m.rated, rateable)}`);
  for (const [outcome, n] of Object.entries(m.byOutcome)) console.log(`  Ended as ${outcome}: ${share(n, m.asked)}`);
  console.log('Processing');
  console.log(`  Deposits with a final status: ${m.finalDeposits}`);
  console.log(`  Failed attempts: ${m.failedAttempts}, deposits retried: ${m.retriedDeposits}`);
  console.log(`  File rows not accepted: ${share(m.rejectedRows, m.rows)}`);
  const median = m.medianSecondsToFinal;
  console.log(`  Median time from upload to final status: ${median === null ? 'no data' : `${Math.round(median)} seconds`}`);
  console.log(`Gaps to review (${m.gaps.length})`);
  for (const g of m.gaps) {
    console.log(`  [${g.userId}] ${g.outcome}${g.helpful === false ? ', not helpful' : ''}: ${g.question}`);
  }
  if (m.gaps.length > 0) {
    console.log('  Not every "not_available" is a gap: refusing a banker the manager-only routing code is correct.');
  }
} finally {
  await pool.end();
}
