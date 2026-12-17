import { readdirSync, readFileSync } from 'node:fs';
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
