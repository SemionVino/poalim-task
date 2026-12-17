import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import pg from 'pg';
import { setupDatabase } from '../scripts/setup-db';
import { reloadPolicies } from '../src/server/policies/index-policies';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { searchTokens } from '../src/server/policies/hebrew';
import { parsePolicy } from '../src/server/policies/parse';
import { getRuleInForce, searchPolicies } from '../src/server/policies/policies';
import type { PolicyHit } from '../src/shared/types';
import { users } from './helpers';

const TODAY = '2026-12-17';
const refs = (hits: PolicyHit[]) => hits.map((h) => `${h.documentId} v${h.version} §${h.section}`);
const search = async (user: keyof typeof users, query: string, includeArchived = false) =>
  refs(await searchPolicies(users[user], query, { includeArchived, today: TODAY }));
const readPolicy = (name: string) => readFileSync(join('policies', name), 'utf8');

describe('Hebrew words', () => {
  test('attached letters are handled', () => {
    expect(searchTokens('לבדיקה')).toContain('בדיקה');
  });
  test.each([
    ['הפקדה', 'הפקדות'],
    ['ניסיון', 'ניסיונות'],
    ['סכום', 'סכומים'],
    ['סניף', 'סניפים'],
  ])('%s and %s share a token', (a, b) => {
    expect(searchTokens(a).filter((t) => searchTokens(b).includes(t))).not.toEqual([]);
  });
  test('the Hebrew hyphen separates words, and number commas and quote marks are dropped', () => {
    expect(searchTokens('אי־התאמה')).toContain('אי');
    expect(searchTokens('50,000 ש״ח')).toEqual(expect.arrayContaining(['50000', 'שח']));
  });
  test('question words are ignored', () => {
    expect(searchTokens('מה של את')).toEqual([]);
  });
});

describe('policy files', () => {
  test('contain the four required documents', () => {
    const parsed = readdirSync('policies').map((f) => parsePolicy(readPolicy(f)));
    expect(parsed.map((p) => `${p.id} v${p.version} ${p.status} ${p.roles.join('+')}`).sort()).toEqual([
      'DEP-MANAGER v1 active manager',
      'DEP-OPS v1 active banker+manager',
      'DEP-POLICY v2 archived banker+manager',
      'DEP-POLICY v3 active banker+manager',
    ]);
  });
  test.each([2, 3])('the threshold used by the system in v%s is the one written in section 2', (version) => {
    const policy = parsePolicy(readPolicy(`DEP-POLICY-v${version}.md`));
    const written = policy.sections.find((s: { number: number }) => s.number === 2)!.body;
    expect(written).toContain(`${Number(policy.threshold!.amount).toLocaleString('en-US')} ש״ח ומעלה`);
  });
  test('a file with a missing field or an unnumbered section is refused', () => {
    const good = readPolicy('DEP-OPS-v1.md');
    expect(() => parsePolicy(good.replace(/^roles:.*$/m, ''))).toThrow(/roles/);
    expect(() => parsePolicy(good.replace('## 2. ', '## '))).toThrow(/section/i);
  });
  test('the manager routing code appears in no other project file', () => {
    const code = /RT-[\w-]+/.exec(readPolicy('DEP-MANAGER-v1.md'))![0];
    const files = readdirSync('.', { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => join(f.parentPath, f.name))
      .filter((f) => !/^(node_modules|\.git|\.superpowers|dist)[\\/]/.test(f) && !f.endsWith('DEP-MANAGER-v1.md'));
    expect(files.length).toBeGreaterThan(10);
    expect(files.filter((f) => readFileSync(f).includes(code))).toEqual([]);
  });
});

describe('search', () => {
  test('a question about the current threshold finds only the active version', async () => {
    const found = await search('north', 'מה הסף הנוכחי לבדיקה ידנית');
    expect(found).toContain('DEP-POLICY v3 §2');
    expect(found.join()).not.toContain('v2');
  });
  test('a version that is not yet in force stays hidden even with the archive', async () => {
    // v2 is the archived version and started in 2025; v3 starts on 2026-07-01.
    const hits = await searchPolicies(users.north, 'סף לבדיקה ידנית', { includeArchived: true, today: '2026-06-30' });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.filter((h) => h.validFrom > '2026-06-30')).toEqual([]);
  });

  test('the archive is available on request', async () => {
    expect(await search('north', 'סף היסטורי לבדיקה ידנית', true)).toContain('DEP-POLICY v2 §2');
  });
  test('a question about retry finds the retry section first', async () => {
    expect((await search('north', 'מתי אפשר להפעיל ניסיון חוזר'))[0]).toBe('DEP-OPS v1 §4');
  });
  test('the manager procedure is never returned to a banker', async () => {
    for (const archived of [false, true]) {
      expect((await search('north', 'קוד ניתוב למנהלים', archived)).join()).not.toContain('DEP-MANAGER');
    }
    expect(await search('manager', 'קוד ניתוב למנהלים')).toContain('DEP-MANAGER v1 §2');
  });
  test.each(['משכנתא לזוג צעיר', '', '?!', "'); drop table users; --"])('"%s" finds nothing', async (query) => {
    expect(await search('north', query)).toEqual([]);
  });
});

describe('rule in force', () => {
  test.each([
    [TODAY, '50000.00', 3],
    ['2026-07-01', '50000.00', 3],
    ['2026-06-30', '75000.00', 2],
  ])('on %s the threshold is %s', async (day, threshold, version) => {
    expect(await getRuleInForce(day)).toEqual({ documentId: 'DEP-POLICY', version, section: 2, currency: 'ILS', threshold });
  });
  test('a date with no rule is an error, not a guess', async () => {
    await expect(getRuleInForce('2024-01-01')).rejects.toThrow();
  });
});

describe('reloading the procedures', () => {
  test('database setup refuses the same changes as the reload', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'policies-'));
    cpSync('policies', folder, { recursive: true });
    const file = join(folder, 'DEP-POLICY-v3.md');
    writeFileSync(file, readFileSync(file, 'utf8').replace('threshold_amount: 50000', 'threshold_amount: 40000'));
    await expect(setupDatabase(process.env.DATABASE_URL!, { policies: folder })).rejects.toThrow(/does not state the threshold/);
    rmSync(folder, { recursive: true, force: true });
    expect(await getRuleInForce(TODAY)).toMatchObject({ threshold: '50000.00' });
  });

  /** A copy of the real folder, changed by the test. The reload is tried against the test database. */
  async function reload(change: (folder: string) => void = () => {}) {
    const folder = mkdtempSync(join(tmpdir(), 'policies-'));
    cpSync('policies', folder, { recursive: true });
    change(folder);
    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      return await reloadPolicies(db, folder, TODAY);
    } finally {
      await db.end();
      rmSync(folder, { recursive: true, force: true });
    }
  }
  const edit = (file: string, from: string, to: string) => (folder: string) => {
    const path = join(folder, file);
    const text = readFileSync(path, 'utf8');
    if (!text.includes(from)) throw new Error(`${file} no longer contains ${from}`);
    writeFileSync(path, text.replace(from, to));
  };

  test('a valid folder is loaded and reports the rule in force', async () => {
    const loaded = await reload();
    expect(loaded.documents).toHaveLength(4);
    expect(loaded.rule).toEqual({ version: 3, currency: 'ILS', threshold: '50000.00' });
  });

  const SENTENCE = 'בסכום של 50,000 ש״ח ומעלה';
  test.each([
    ['the sentence states a longer number', edit('DEP-POLICY-v3.md', SENTENCE, 'בסכום של 150,000 ש״ח ומעלה'), /does not state the threshold/],
    ['the old number is only mentioned in passing', edit('DEP-POLICY-v3.md', SENTENCE, 'בסכום של 60,000 ש״ח ומעלה (עד כה 50,000)'), /does not state the threshold/],
    ['the header names a currency the text does not', edit('DEP-POLICY-v3.md', 'threshold_currency: ILS', 'threshold_currency: USD'), /shekels/],
    ['the version in force is archived', edit('DEP-POLICY-v3.md', 'status: active', 'status: archived'), /archived/],
    ['the header and the text disagree', edit('DEP-POLICY-v3.md', 'threshold_amount: 50000', 'threshold_amount: 40000'), /does not state the threshold/],
    ['two rule versions overlap', edit('DEP-POLICY-v2.md', 'valid_to: 2026-06-30', 'valid_to: 2026-12-31'), /overlap/],
    ['no rule is in force', edit('DEP-POLICY-v3.md', 'valid_from: 2026-07-01', 'valid_from: 2027-01-01'), /in force/],
    ['the folder is empty', (folder: string) => readdirSync(folder).forEach((file) => rmSync(join(folder, file))), /no procedure/i],
  ])('refused when %s, and the old index stays', async (_name, change, message) => {
    await expect(reload(change)).rejects.toThrow(message);
    expect(await getRuleInForce(TODAY)).toMatchObject({ version: 3, threshold: '50000.00' });
    expect(await search('north', 'סף לבדיקה ידנית')).toContain('DEP-POLICY v3 §2');
  });
});
