// Is the system helping the people who use it? Ratings and gaps from the assistant, outcomes from processing.
import type { FeedbackReason, User } from '../shared/types';
import { pool } from './db';
import { NotFoundError } from './errors';

const OPEN_GAP = `(outcome <> 'answered' or helpful = false) and resolved_at is null`;

export async function rateAnswer(user: User, questionId: string, helpful: boolean, reason?: FeedbackReason): Promise<void> {
  const { rowCount } = await pool.query(
    // A withheld answer or an outage is not an answer to judge. It is listed as a gap instead.
    `update assistant_questions set helpful = $3, reason = $4
     where id::text = $1 and user_id = $2 and outcome in ('answered', 'not_available')`,
    [questionId, user.id, helpful, helpful ? null : (reason ?? null)],
  );
  if (!rowCount) throw new NotFoundError();
}

export interface Gap {
  id: string;
  question: string;
  userId: string;
  outcome: string;
  helpful: boolean | null;
  answer: string | null;
  sources: string[];
  tools: string[];
  reason: FeedbackReason | null;
}

/** Fixed rules, so that a reviewer can tell why a step was suggested. */
export function nextStep(gap: { outcome: string; reason: string | null }): string {
  if (gap.outcome === 'unavailable') return 'Check the API key and the AI service.';
  if (gap.outcome === 'unverified') return 'Reproduce it, and add the question to evals/cases.ts.';
  if (gap.outcome === 'not_available') return 'Ask the procedure owner whether this should be covered.';
  if (gap.reason === 'wrong') return 'Compare with the cited section, then fix the procedure or add an eval case.';
  if (gap.reason === 'unclear') return 'Reword the procedure section or the prompt.';
  if (gap.reason === 'off_topic') return 'Check which tools ran; the data may be missing.';
  return 'Ask the banker what was missing.';
}

/** Closes one open gap with a note on what was done. It stays in the table, and in the success metric. */
export async function resolveGap(idPrefix: string, note: string): Promise<void> {
  if (!/^[0-9a-f-]{8,36}$/.test(idPrefix)) throw new Error('Give at least 8 characters of the id from the report');
  if (!note.trim()) throw new Error('Add a note saying what was done');
  const { rows } = await pool.query(
    `select id from assistant_questions where ${OPEN_GAP} and id::text like $1 || '%'`,
    [idPrefix],
  );
  if (rows.length === 0) throw new Error(`No open gap starts with ${idPrefix}`);
  if (rows.length > 1) throw new Error(`${rows.length} open gaps start with ${idPrefix}; give more characters`);
  await pool.query('update assistant_questions set resolution = $2, resolved_at = now() where id = $1', [rows[0].id, note.trim()]);
}

export interface Metrics {
  asked: number;
  rated: number;
  helpful: number;
  byOutcome: Record<string, number>;
  /** Questions that got no answer from the procedures, or whose answer did not help. Oldest first. */
  gaps: Gap[];
  /** Gaps a reviewer already closed. */
  resolved: number;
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
       (select count(*)::int from assistant_questions where resolved_at is not null) as resolved,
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
    `select id, question, user_id as "userId", outcome, helpful, answer, sources, tools, reason
     from assistant_questions
     where ${OPEN_GAP}
     order by created_at`,
  );
  return {
    ...totals.rows[0],
    byOutcome: Object.fromEntries(outcomes.rows.map((r) => [r.outcome, r.n])),
    gaps: gaps.rows,
  };
}
