// Reading deposits. The user's branches are a condition inside every query, so a caller cannot forget them.
import type { AttemptView, DepositDetails, DepositListItem, DepositStatus, EventView, User } from '../shared/types';
import { pool } from './db';

const COLUMNS = `
  d.deposit_id as "depositId", d.customer_id as "customerId", d.branch_id as "branchId", d.amount, d.currency,
  d.received_date as "receivedDate", d.status, d.batch_id as "batchId",
  exists (select 1 from processing_attempts a where a.deposit_id = d.deposit_id and a.state = 'QUEUED') as queued`;

export async function listDeposits(
  user: User,
  filter: { status?: DepositStatus; q?: string; batchId?: number },
): Promise<DepositListItem[]> {
  const { rows } = await pool.query<DepositListItem>(
    `select ${COLUMNS} from deposits d
     where d.branch_id = any($1::text[])
       and ($2::text is null or d.status = $2)
       and position(upper($3) in upper(d.deposit_id)) > 0
       and ($4::bigint is null or d.batch_id = $4)
     order by d.deposit_id`,
    [user.branches, filter.status ?? null, filter.q?.trim() ?? '', filter.batchId ?? null],
  );
  return rows;
}

/** Null both for a missing deposit and for another branch's deposit. Ignores spaces and letter case in the ID. */
export async function getDeposit(user: User, depositId: string): Promise<DepositDetails | null> {
  const found = await pool.query<DepositListItem & { updatedAt: string }>(
    `select ${COLUMNS}, d.updated_at as "updatedAt" from deposits d
     where upper(d.deposit_id) = upper($1) and d.branch_id = any($2::text[])
     order by d.deposit_id = $1 desc limit 1`,
    [depositId.trim(), user.branches],
  );
  const deposit = found.rows[0];
  if (!deposit) return null;

  const attempts = await pool.query<AttemptView>(
    `select a.attempt_no as "attemptNo", a.state, a.result, a.reason_code as "reasonCode", a.reason_text as "reasonText",
       case when a.policy_document is not null then jsonb_build_object(
         'documentId', a.policy_document, 'version', a.policy_version, 'section', a.policy_section) end as policy,
       u.name as "requestedBy", a.created_at as "createdAt", a.finished_at as "finishedAt"
     from processing_attempts a join users u on u.id = a.requested_by
     where a.deposit_id = $1 order by a.attempt_no`,
    [deposit.depositId],
  );
  const events = await pool.query<EventView>(
    `select e.from_status as "fromStatus", e.to_status as "toStatus", e.result, u.name as "userName",
            e.batch_id as "batchId", a.attempt_no as "attemptNo", e.created_at as "createdAt"
     from deposit_events e join users u on u.id = e.user_id left join processing_attempts a on a.id = e.attempt_id
     where e.deposit_id = $1 order by e.id`,
    [deposit.depositId],
  );

  const last = attempts.rows.findLast((a) => a.state === 'DONE');
  const decided = last && last.result === deposit.status;
  return {
    ...deposit,
    decision: decided ? { reasonCode: last.reasonCode!, reasonText: last.reasonText!, policy: last.policy } : null,
    attempts: attempts.rows,
    events: events.rows,
  };
}
