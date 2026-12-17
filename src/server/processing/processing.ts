// Life of an attempt: QUEUED (a banker asked) -> RUNNING (a worker claimed it) -> DONE (one result, forever).
// The attempts table is the queue, so an attempt and the deposit status always change in the same transaction.
import { setTimeout as sleep } from 'node:timers/promises';
import type { Decision, DepositStatus, User } from '../../shared/types';
import { pool, withTransaction } from '../db';
import { ConflictError, NotFoundError } from '../errors';
import { getBatch } from '../intake/intake';
import { bankToday, getRuleInForce } from '../policies/policies';
import { decide } from './decide';

/** After this long without a result, a claimed attempt is considered abandoned and may be claimed again. */
const LEASE_SECONDS = 30;

type Result = Decision & { status: DepositStatus };

/** Queues the first attempt for the PENDING deposits of this batch in the banker's branches. */
export async function startBatch(user: User, batchId: number): Promise<{ queued: number; alreadyHandled: number }> {
  const batch = await getBatch(user, batchId);
  const total = Object.values(batch.statusCounts).reduce((sum, n) => sum + n, 0);
  // Attempt 1 can exist only once per deposit, so a repeated click inserts nothing.
  const inserted = await pool.query(
    `insert into processing_attempts (deposit_id, attempt_no, requested_by)
     select deposit_id, 1, $1 from deposits
     where batch_id = $2 and status = 'PENDING' and branch_id = any($3::text[])
     order by deposit_id
     on conflict do nothing`,
    [user.id, batchId, user.branches],
  );
  const queued = inserted.rowCount ?? 0;
  return { queued, alreadyHandled: total - queued };
}

/**
 * Queues another attempt for a failed deposit. `afterAttempt` is the failed attempt the banker was looking at:
 * if a newer one exists, this is a repeated click and nothing happens.
 */
export async function retryDeposit(user: User, depositId: string, afterAttempt: number): Promise<{ queued: 0 | 1 }> {
  return withTransaction(async (db) => {
    const deposit = await db.query<{ status: DepositStatus }>(
      'select status from deposits where deposit_id = $1 and branch_id = any($2::text[]) for update',
      [depositId, user.branches],
    );
    if (!deposit.rows[0]) throw new NotFoundError();
    const latest = await db.query<{ attempt_no: number; state: string }>(
      'select attempt_no, state from processing_attempts where deposit_id = $1 order by attempt_no desc limit 1',
      [depositId],
    );
    const last = latest.rows[0];
    if (last && (last.attempt_no > afterAttempt || last.state !== 'DONE')) return { queued: 0 };
    if (!last || last.attempt_no !== afterAttempt || deposit.rows[0].status !== 'FAILED') {
      throw new ConflictError('ניסיון חוזר אפשרי רק עבור הפקדה שעיבודה נכשל.');
    }
    await db.query('insert into processing_attempts (deposit_id, attempt_no, requested_by) values ($1, $2, $3)', [
      depositId,
      afterAttempt + 1,
      user.id,
    ]);
    return { queued: 1 };
  });
}

/** Takes the oldest waiting attempt, or one abandoned by a worker that stopped. */
export async function claimAttempt(): Promise<{ attemptId: number; depositId: string } | null> {
  return withTransaction(async (db) => {
    // SKIP LOCKED lets several workers run side by side without waiting for each other.
    const claimed = await db.query(
      `update processing_attempts set state = 'RUNNING', lease_until = now() + make_interval(secs => $1)
       where id = (select id from processing_attempts
                   where state = 'QUEUED' or (state = 'RUNNING' and lease_until < now())
                   order by id limit 1 for update skip locked)
       returning id, deposit_id, requested_by`,
      [LEASE_SECONDS],
    );
    const attempt = claimed.rows[0];
    if (!attempt) return null;
    // On a second claim the deposit is already PROCESSING, so no status change is recorded twice.
    await db.query(
      `with before as (select deposit_id, batch_id, status from deposits where deposit_id = $1 for update),
            changed as (update deposits d set status = 'PROCESSING', updated_at = now()
                        from before b where d.deposit_id = b.deposit_id and b.status <> 'PROCESSING' returning d.deposit_id)
       insert into deposit_events (deposit_id, batch_id, attempt_id, user_id, from_status, to_status, result)
       select b.deposit_id, b.batch_id, $2, $3, b.status, 'PROCESSING', 'STARTED'
       from before b join changed using (deposit_id)`,
      [attempt.deposit_id, attempt.id, attempt.requested_by],
    );
    return { attemptId: attempt.id, depositId: attempt.deposit_id };
  });
}

async function evaluate(job: { deposit_id: string; attempt_no: number; amount: string; currency: string }): Promise<Result> {
  const failFirst = (process.env.DEMO_FAIL_FIRST_ATTEMPT ?? '').split(',').map((id) => id.trim());
  if (job.attempt_no === 1 && failFirst.includes(job.deposit_id)) {
    return {
      status: 'FAILED',
      reasonCode: 'SIMULATED_CORE_TIMEOUT',
      reasonText: 'מערכת הליבה לא הגיבה בזמן (כשל מדומה לצורך התרגיל). אפשר להפעיל ניסיון חוזר.',
      policy: null,
    };
  }
  try {
    return decide(job, await getRuleInForce(bankToday()));
  } catch (err) {
    console.error(`Processing ${job.deposit_id} failed:`, err);
    return { status: 'FAILED', reasonCode: 'PROCESSING_ERROR', reasonText: 'אירעה שגיאה פנימית בעיבוד.', policy: null };
  }
}

/** Processes a claimed attempt. Running the same attempt twice gives one result: only one caller can close it. */
export async function runAttempt(attemptId: number): Promise<'finished' | 'already_done'> {
  const { rows } = await pool.query(
    `select a.deposit_id, a.attempt_no, a.state, a.requested_by, d.batch_id, d.amount, d.currency
     from processing_attempts a join deposits d using (deposit_id) where a.id = $1`,
    [attemptId],
  );
  const job = rows[0];
  if (!job) throw new Error(`Attempt ${attemptId} does not exist`);
  if (job.state === 'DONE') return 'already_done';

  await sleep(Number(process.env.PROCESSING_DELAY_MS ?? 0)); // simulated work, outside any transaction
  const result = await evaluate(job);

  return withTransaction(async (db) => {
    const closed = await db.query(
      `update processing_attempts
       set state = 'DONE', finished_at = now(), result = $2, reason_code = $3, reason_text = $4,
           policy_document = $5, policy_version = $6, policy_section = $7
       where id = $1 and state = 'RUNNING'`,
      [attemptId, result.status, result.reasonCode, result.reasonText,
        result.policy?.documentId, result.policy?.version, result.policy?.section],
    );
    if (closed.rowCount === 0) return 'already_done';
    await db.query('update deposits set status = $2, updated_at = now() where deposit_id = $1', [job.deposit_id, result.status]);
    await db.query(
      `insert into deposit_events (deposit_id, batch_id, attempt_id, user_id, from_status, to_status, result)
       values ($1, $2, $3, $4, 'PROCESSING', $5, $6)`,
      [job.deposit_id, job.batch_id, attemptId, job.requested_by, result.status, result.reasonCode],
    );
    return 'finished';
  });
}
