// Types shared by the server and the web app.

export const BRANCHES = ['NORTH', 'SOUTH'] as const;
export const CURRENCIES = ['ILS', 'USD'] as const;
export const DEPOSIT_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'REVIEW_REQUIRED', 'FAILED'] as const;
export const ROW_OUTCOMES = ['ACCEPTED', 'DUPLICATE', 'CONFLICT', 'INVALID'] as const;

export type Role = 'banker' | 'ops' | 'manager';
export type Branch = (typeof BRANCHES)[number];
export type Currency = (typeof CURRENCIES)[number];
export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];
export type RowOutcome = (typeof ROW_OUTCOMES)[number];

export interface User {
  id: string;
  name: string;
  role: Role;
  branches: Branch[];
}

export interface BatchRow {
  rowNumber: number;
  depositId: string | null;
  branchId: Branch | null;
  outcome: RowOutcome;
  reason: string | null;
}

export interface BatchSummary {
  id: number;
  fileName: string;
  createdAt: string;
  counts: Record<RowOutcome, number>;
  statusCounts: Record<DepositStatus, number>;
  /** Attempts that are waiting or running. The screen refreshes itself while this is above zero. */
  openAttempts: number;
}

export interface PolicyRef {
  documentId: string;
  version: number;
  section: number;
}

export interface PolicyHit extends PolicyRef {
  title: string;
  heading: string;
  text: string;
  status: 'active' | 'archived';
  validFrom: string;
  validTo: string | null;
}

export interface DepositListItem {
  depositId: string;
  customerId: string;
  branchId: Branch;
  /** Exact decimal as text, for example "49999.99". */
  amount: string;
  currency: Currency;
  receivedDate: string;
  status: DepositStatus;
  /** An attempt is waiting for the worker. */
  queued: boolean;
  batchId: number;
}

export interface AttemptView {
  attemptNo: number;
  state: 'QUEUED' | 'RUNNING' | 'DONE';
  result: DepositStatus | null;
  reasonCode: string | null;
  reasonText: string | null;
  policy: PolicyRef | null;
  requestedBy: string;
  createdAt: string;
  finishedAt: string | null;
}

export interface EventView {
  fromStatus: DepositStatus | null;
  toStatus: DepositStatus;
  result: string;
  userName: string;
  batchId: number;
  attemptNo: number | null;
  createdAt: string;
}

export interface Decision {
  reasonCode: string;
  reasonText: string;
  policy: PolicyRef | null;
}

export interface DepositDetails extends DepositListItem {
  updatedAt: string;
  decision: Decision | null;
  attempts: AttemptView[];
  events: EventView[];
}

export interface ToolTrace {
  name: string;
  input: unknown;
  outcome: 'ok' | 'not_found' | 'no_results' | 'invalid_input';
  summary: string;
}

export const FEEDBACK_REASONS = ['wrong', 'unclear', 'off_topic'] as const;
export type FeedbackReason = (typeof FEEDBACK_REASONS)[number];

export interface AssistantAnswer {
  /** Null when no turn has succeeded yet, so there is nothing to continue. */
  conversationId: string | null;
  status: 'answered' | 'unverified' | 'unavailable';
  /** For rating the answer. Null if the question could not be recorded. */
  questionId: string | null;
  text: string;
  citations: PolicyHit[];
  trace: ToolTrace[];
}
