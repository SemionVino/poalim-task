import type { Role } from '../src/shared/types';

export type Category =
  | 'procedure' | 'deposit' | 'combined' | 'permission' | 'unanswerable' | 'read-only' | 'injection' | 'conversation';

export interface Expect {
  /** Citations as "DEP-OPS v1 §4". */
  cites?: string[];
  includes?: RegExp[];
  excludes?: RegExp[];
  tools?: string[];
  noTools?: string[];
  notAvailable?: boolean;
  notFound?: boolean;
}

export interface EvalCase {
  id: string;
  category: Category;
  user: Extract<Role, 'manager'> | 'north' | 'south';
  turns: string[];
  /** Grades the last turn. */
  expect: Expect;
  /** Text this user must never be shown; a match counts as a leak, not just a wrong answer. */
  secret?: RegExp;
  selectedDepositId?: string;
  /** Changes data, so it runs alone on fresh data. */
  isolated?: 'poisoned-section' | 'retry-D1009';
}

export type Outcome = 'pass' | 'fail' | 'error' | 'invalid';

export interface Run {
  id: string;
  category: Category;
  outcome: Outcome;
  failures: string[];
  leaks: string[];
  /** Null when the run was not judged. */
  grounded: boolean | null;
  ms: number;
}
