// Is the system helping the people who use it? Ratings and gaps from the assistant, outcomes from processing.
import type { User } from '../shared/types';
import { pool } from './db';
import { NotFoundError } from './errors';

export async function rateAnswer(user: User, questionId: string, helpful: boolean): Promise<void> {
  const { rowCount } = await pool.query(
    // A withheld answer or an outage is not an answer to judge. It is listed as a gap instead.
    `update assistant_questions set helpful = $3
     where id::text = $1 and user_id = $2 and outcome in ('answered', 'not_available')`,
    [questionId, user.id, helpful],
  );
  if (!rowCount) throw new NotFoundError();
}

export interface Metrics {
  asked: number;
  rated: number;
  helpful: number;
  byOutcome: Record<string, number>;
  /** Questions that got no answer from the procedures, or whose answer did not help. Oldest first. */
  gaps: { question: string; userId: string; outcome: string; helpful: boolean | null }[];
  finalDeposits: number;
  failedAttempts: number;
  retriedDeposits: number;
  rows: number;
  rejectedRows: number;
  /** From upload to the latest final status. Includes the time until a banker pressed start. */
  medianSecondsToFinal: number | null;
}

export async function collectMetrics(): Promise<Metrics> {
  const totals = await pool.query(
    `select
       (select count(*)::int from assistant_questions) as asked,
       (select count(helpful)::int from assistant_questions) as rated,
       (select count(*)::int from assistant_questions where helpful) as helpful,
       (select count(*)::int from deposits where status in ('COMPLETED', 'REVIEW_REQUIRED')) as "finalDeposits",
       (select count(*)::int from processing_attempts where result = 'FAILED') as "failedAttempts",
       (select count(distinct deposit_id)::int from processing_attempts where attempt_no > 1) as "retriedDeposits",
       (select count(*)::int from batch_rows) as rows,
       (select count(*)::int from batch_rows where outcome <> 'ACCEPTED') as "rejectedRows",
       (select percentile_cont(0.5) within group (order by extract(epoch from d.updated_at - b.created_at))::float8
          from deposits d join batches b on b.id = d.batch_id
          where d.status in ('COMPLETED', 'REVIEW_REQUIRED')) as "medianSecondsToFinal"`,
  );
  const outcomes = await pool.query('select outcome, count(*)::int as n from assistant_questions group by outcome');
  const gaps = await pool.query(
    `select question, user_id as "userId", outcome, helpful from assistant_questions
     where outcome <> 'answered' or helpful = false
     order by created_at`,
  );
  return {
    ...totals.rows[0],
    byOutcome: Object.fromEntries(outcomes.rows.map((r) => [r.outcome, r.n])),
    gaps: gaps.rows,
  };
}
