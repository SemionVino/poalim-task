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
