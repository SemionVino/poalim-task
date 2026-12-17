import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ClientBase } from 'pg';
import { searchTokens } from './hebrew';
import { parsePolicy } from './parse';

/** Replaces the whole index with the files in the folder. Call inside a transaction. */
export async function indexPolicies(db: ClientBase, folder: string): Promise<number> {
  const policies = readdirSync(folder)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      try {
        return parsePolicy(readFileSync(join(folder, file), 'utf8'));
      } catch (err) {
        throw new Error(`${file}: ${(err as Error).message}`);
      }
    });
  await db.query('delete from policy_sections');
  await db.query('delete from policy_documents');
  for (const p of policies) {
    await db.query(
      `insert into policy_documents
         (document_id, version, title, status, roles, valid_from, valid_to, threshold_currency, threshold_amount)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [p.id, p.version, p.title, p.status, p.roles, p.validFrom, p.validTo, p.threshold?.currency, p.threshold?.amount],
    );
    for (const s of p.sections) {
      // Words in titles count for more than words in the text.
      await db.query(
        `insert into policy_sections (document_id, version, section, heading, body, search)
         values ($1, $2, $3, $4, $5,
                 setweight(to_tsvector('simple', $6), 'A') || setweight(to_tsvector('simple', $7), 'C'))`,
        [p.id, p.version, s.number, s.heading, s.body,
          searchTokens(`${p.title} ${s.heading}`).join(' '), searchTokens(s.body).join(' ')],
      );
    }
  }
  return policies.length;
}

export interface LoadedPolicies {
  documents: { id: string; version: number; status: string }[];
  rule: { version: number; currency: string; threshold: string };
}

/**
 * Re-indexes a changed folder, and keeps the old index if the result could not be trusted.
 * The checks run inside the same transaction, so nobody ever reads a half-loaded or refused version.
 */
export async function reloadPolicies(db: ClientBase, folder: string, today: string): Promise<LoadedPolicies> {
  await db.query('begin');
  try {
    const rule = await indexCheckedPolicies(db, folder, today);
    const { rows: documents } = await db.query(
      `select document_id as id, version, status from policy_documents order by document_id, version`,
    );
    await db.query('commit');
    return { documents, rule };
  } catch (err) {
    await db.query('rollback');
    throw err;
  }
}

/** Indexes the folder and refuses a result that could not be trusted. Call inside a transaction. */
export async function indexCheckedPolicies(db: ClientBase, folder: string, today: string): Promise<LoadedPolicies['rule']> {
  if ((await indexPolicies(db, folder)) === 0) throw new Error(`No procedure files (*.md) in ${folder}`);
  return checkRule(db, today);
}

/** The processing rule must be unambiguous on every day, and must say what the procedure text says. */
async function checkRule(db: ClientBase, today: string): Promise<LoadedPolicies['rule']> {
  const overlap = await db.query(
    `select a.version as first, b.version as second
     from policy_documents a
     join policy_documents b on b.document_id = a.document_id and b.version > a.version
     where a.threshold_amount is not null and b.threshold_amount is not null
       and daterange(a.valid_from, a.valid_to, '[]') && daterange(b.valid_from, b.valid_to, '[]')`,
  );
  if (overlap.rows[0]) {
    throw new Error(`Rule versions ${overlap.rows[0].first} and ${overlap.rows[0].second} overlap in their validity dates`);
  }
  const { rows } = await db.query(
    `select d.version, d.threshold_currency as currency, d.threshold_amount as threshold, d.status, s.body,
            d.valid_from <= $1::date and (d.valid_to is null or d.valid_to >= $1::date) as "inForce"
     from policy_documents d
     left join policy_sections s on s.document_id = d.document_id and s.version = d.version and s.section = 2
     where d.document_id = 'DEP-POLICY' and d.threshold_amount is not null`,
    [today],
  );
  for (const row of rows) {
    // The sentence checked below is written in shekels, so the header cannot name another currency.
    if (row.currency !== 'ILS') {
      throw new Error(`DEP-POLICY v${row.version} states its threshold in shekels, but its header says ${row.currency}`);
    }
    const written = Number(row.threshold).toLocaleString('en-US');
    // Every "<number> ש״ח ומעלה" in the section must be the header's number. Finding the number anywhere is not enough.
    const stated = [...(row.body ?? '').matchAll(/([\d,.]*\d) ש״ח ומעלה/g)].map((match) => match[1]);
    if (stated.length === 0 || stated.some((amount) => amount !== written)) {
      throw new Error(`Section 2 of DEP-POLICY v${row.version} does not state the threshold in its header (${written})`);
    }
  }
  const inForce = rows.filter((row) => row.inForce);
  if (inForce.length !== 1) throw new Error(`Expected one DEP-POLICY rule in force on ${today}, found ${inForce.length}`);
  const { version, currency, threshold, status } = inForce[0];
  // Processing would use it while the assistant's search hides it.
  if (status !== 'active') throw new Error(`DEP-POLICY v${version} is in force today but marked ${status}`);
  return { version, currency, threshold };
}
