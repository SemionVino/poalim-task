// npm run metrics: the success metric, the processing numbers and the list of gaps.
import { pool } from '../src/server/db';
import { collectMetrics, nextStep } from '../src/server/metrics';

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
  console.log(`Gaps to review (${m.gaps.length}), already handled: ${m.resolved}`);
  for (const g of m.gaps) {
    const verdict = g.helpful === false ? `, not helpful${g.reason ? ` (${g.reason})` : ''}` : '';
    console.log(`\n  ${g.id.slice(0, 8)}  [${g.userId}] ${g.outcome}${verdict}`);
    console.log(`    Question: ${g.question}`);
    console.log(`    Answer:   ${g.answer ?? '(the turn broke, nothing was shown)'}`);
    console.log(`    Sources:  ${g.sources.join(', ') || '-'}`);
    console.log(`    Tools:    ${g.tools.join(', ') || '-'}`);
    console.log(`    Next:     ${nextStep(g)}`);
  }
  if (m.gaps.length > 0) console.log('\n  Close one with: npm run metrics:resolve -- <id> "what was done"');
  if (m.gaps.length > 0) {
    console.log('  Not every "not_available" is a gap: refusing a banker the manager-only routing code is correct.');
  }
} finally {
  await pool.end();
}
