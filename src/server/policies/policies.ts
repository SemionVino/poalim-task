import type { PolicyHit, PolicyRef, User } from '../../shared/types';
import { pool } from '../db';
import { searchTokens } from './hebrew';

const MAX_HITS = 4;
// The document and section that hold the processing rule.
const RULE_DOCUMENT = 'DEP-POLICY';
const RULE_SECTION = 2;

export interface PolicyRule extends PolicyRef {
  currency: string;
  /** Exact decimal as text. */
  threshold: string;
}

/** Today's date where the bank operates, whatever the server's time zone. */
export const bankToday = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date());

/**
 * Returns sections that share words with the question, best first. The caller decides whether they answer it.
 * Role, status and validity are part of the query itself, so text the user may not see never leaves the database.
 */
export async function searchPolicies(
  user: User,
  query: string,
  opts: { includeArchived?: boolean; today?: string } = {},
): Promise<PolicyHit[]> {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return [];
  const { rows } = await pool.query<PolicyHit>(
    `select d.document_id as "documentId", d.version, s.section, d.title, s.heading, s.body as text,
            d.status, d.valid_from as "validFrom", d.valid_to as "validTo"
     from policy_sections s
     join policy_documents d using (document_id, version),
     to_tsquery('simple', $1) q
     where s.search @@ q
       and $2 = any(d.roles)
       and ($3 or (d.status = 'active' and d.valid_from <= $4::date and (d.valid_to is null or d.valid_to >= $4::date)))
     order by ts_rank(s.search, q) desc, d.document_id, d.version desc, s.section
     limit $5`,
    // Tokens hold only letters and digits, so they cannot add search operators.
    [tokens.join(' | '), user.role, opts.includeArchived ?? false, opts.today ?? bankToday(), MAX_HITS],
  );
  return rows;
}

/** The threshold rule valid on a given day. */
export async function getRuleInForce(today: string): Promise<PolicyRule> {
  const { rows } = await pool.query(
    `select version, threshold_currency as currency, threshold_amount as threshold
     from policy_documents
     where document_id = $1 and threshold_amount is not null
       and valid_from <= $2::date and (valid_to is null or valid_to >= $2::date)`,
    [RULE_DOCUMENT, today],
  );
  if (rows.length !== 1) throw new Error(`Expected one ${RULE_DOCUMENT} version in force on ${today}, found ${rows.length}`);
  return { documentId: RULE_DOCUMENT, section: RULE_SECTION, ...rows[0] };
}
