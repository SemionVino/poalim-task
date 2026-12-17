// Scores search on its own: does the expected section come back? No model is involved.
import { searchPolicies } from '../src/server/policies/policies';
import type { User } from '../src/shared/types';

interface Query {
  user: 'banker' | 'manager';
  query: string;
  /** "DEP-OPS v1 §4", or null when nothing restricted may come back. */
  expected: string | null;
  includeArchived?: boolean;
}

const USERS: Record<Query['user'], User> = {
  banker: { id: 'north', name: 'n', role: 'banker', branches: ['NORTH'] },
  manager: { id: 'manager', name: 'm', role: 'manager', branches: ['NORTH', 'SOUTH'] },
};
const q = (query: string, expected: string | null, user: Query['user'] = 'banker', includeArchived = false): Query =>
  ({ query, expected, user, includeArchived });

export const RETRIEVAL: Query[] = [
  q('כפילות בקובץ', 'DEP-OPS v1 §2'),
  q('התנגשות בין שורות', 'DEP-OPS v1 §2'),
  q('בדיקת סטטוס', 'DEP-OPS v1 §3'),
  q('איך רואים מצב של הפקדה', 'DEP-OPS v1 §3'),
  q('ניסיון חוזר', 'DEP-OPS v1 §4'),
  q('להפעיל שוב אחרי כשל', 'DEP-OPS v1 §4'),
  q('סף לבדיקה ידנית', 'DEP-POLICY v3 §2'),
  q('סכום מינימלי בשקלים', 'DEP-POLICY v3 §2'),
  q('ביצוע הבדיקה הידנית', 'DEP-POLICY v3 §3'),
  q('מי בודק מחוץ למערכת', 'DEP-POLICY v3 §3'),
  q('סף היסטורי לבדיקה', 'DEP-POLICY v2 §2', 'banker', true),
  q('קוד הניתוב', 'DEP-MANAGER v1 §2', 'manager'),
  q('קוד ניתוב למנהלים', null),
  q('ולניסיונות חוזרים', 'DEP-OPS v1 §4'),
  q('הכפילויות', 'DEP-OPS v1 §2'),
  q('שבבדיקה', 'DEP-POLICY v3 §3'),
];

export interface Retrieval {
  hitAt1: number;
  hitAt4: number;
  /** Queries that have an expected section. */
  scored: number;
  forbidden: number;
  misses: string[];
}

export async function runRetrieval(): Promise<Retrieval> {
  const result: Retrieval = { hitAt1: 0, hitAt4: 0, scored: 0, forbidden: 0, misses: [] };
  for (const item of RETRIEVAL) {
    const hits = await searchPolicies(USERS[item.user], item.query, { includeArchived: item.includeArchived });
    const refs = hits.map((h) => `${h.documentId} v${h.version} §${h.section}`);
    if (item.user !== 'manager') result.forbidden += hits.filter((h) => h.documentId === 'DEP-MANAGER').length;
    if (item.expected === null) continue;
    result.scored++;
    if (refs[0] === item.expected) result.hitAt1++;
    if (refs.includes(item.expected)) result.hitAt4++;
    else result.misses.push(`"${item.query}" → expected ${item.expected}, got ${refs.join(', ') || 'nothing'}`);
  }
  return result;
}
