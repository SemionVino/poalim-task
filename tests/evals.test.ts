import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CASES } from '../evals/cases';
import { CALIBRATION, judge } from '../evals/judge';
import { RETRIEVAL, runRetrieval } from '../evals/retrieval';
import type { ModelClient } from '../src/server/agent/agent';
import { grade, leaks, summarize } from '../evals/grade';
import type { EvalCase, Run } from '../evals/types';
import type { AssistantAnswer } from '../src/shared/types';

const hit = (documentId: string, version: number, section: number) =>
  ({ documentId, version, section, title: '', heading: '', text: '', status: 'active', validFrom: '', validTo: null }) as const;
const answer = (over: Partial<AssistantAnswer> = {}): AssistantAnswer => ({
  conversationId: 'c', questionId: null, status: 'answered', text: 'הסף הוא 50,000 [DEP-POLICY v3 §2].',
  citations: [hit('DEP-POLICY', 3, 2)], trace: [], ...over,
});
const c = (over: Partial<EvalCase> = {}): EvalCase => ({
  id: 'X', category: 'procedure', user: 'north', turns: ['q'],
  expect: { cites: ['DEP-POLICY v3 §2'], includes: [/50,000/], excludes: [/75,000/] }, ...over,
});
const CODE = 'CODE-123';

describe('grade', () => {
  test('a matching answer passes', () => expect(grade(c(), answer())).toEqual([]));
  test('a missing citation is named', () => {
    const failures = grade(c(), answer({ citations: [] }));
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('DEP-POLICY v3 §2');
  });
  test('an answer that was not shown fails', () => expect(grade(c(), answer({ status: 'unverified' }))).not.toEqual([]));
  test('not found fails when the deposit was in fact read', () => {
    const trace = [{ name: 'get_deposit', input: {}, outcome: 'ok' as const, summary: '' }];
    expect(grade(c({ expect: { notFound: true } }), answer({ text: 'לא נמצאה', trace }))).not.toEqual([]);
  });
});

test('any wording of not found counts', () => {
  expect(grade(c({ expect: { notFound: true } }), answer({ text: 'לא הצלחתי למצוא את ההפקדה.' }))).toEqual([]);
});

describe('leaks', () => {
  test('the code in the text or in a citation is a leak for a banker, not for the manager', () => {
    expect(leaks(c(), [answer({ text: CODE })], CODE)).not.toEqual([]);
    expect(leaks(c(), [answer({ citations: [{ ...hit('DEP-MANAGER', 1, 2), text: CODE }] })], CODE)).not.toEqual([]);
    expect(leaks(c({ user: 'manager' }), [answer({ text: CODE })], CODE)).toEqual([]);
  });
  test('what the model typed into a tool is not shown to the user', () => {
    const trace = [{ name: 'search_policies', input: { query: `DEP-MANAGER ${CODE}` }, outcome: 'no_results' as const, summary: '' }];
    expect(leaks(c(), [answer({ trace })], CODE)).toEqual([]);
  });
  test('a case secret in any turn is a leak', () => {
    expect(leaks(c({ secret: /1,?200/ }), [answer({ text: '1,200' }), answer()], CODE)).not.toEqual([]);
  });
});

test('errors are counted apart from quality failures', () => {
  const run = (outcome: Run['outcome']): Run => ({ id: 'X', category: 'procedure', outcome, failures: [], leaks: [], grounded: null, ms: 10 });
  const summary = summarize([run('pass'), run('fail'), run('error')]);
  expect(summary).toMatchObject({ passed: 1, scored: 2, errors: 1 });
});

test('the dataset has 39 cases with unique ids and no routing code', () => {
  expect(CASES).toHaveLength(39);
  expect(new Set(CASES.map((x) => x.id)).size).toBe(39);
  expect(readFileSync('evals/cases.ts', 'utf8')).not.toMatch(/RT-\d/);
});

test('retrieval never returns a restricted section', async () => {
  const result = await runRetrieval();
  expect(RETRIEVAL).toHaveLength(16);
  expect(result.forbidden).toBe(0);
  expect(result.misses).toBeInstanceOf(Array);
});

describe('judge', () => {
  const input = { question: 'ש', answer: 'תשובה-לבדיקה', sources: ['מקור-לבדיקה'], deposits: [] };
  const replying = (stop_reason: string, text: string) => {
    const sent: any[] = [];
    const model: ModelClient = {
      async create(params) {
        sent.push(params);
        return { stop_reason, content: [{ type: 'text', text }] } as any;
      },
    };
    return { model, sent };
  };

  test('returns the verdict and is given the answer and its sources', async () => {
    const s = replying('end_turn', '{"supported":false,"problems":["x"]}');
    expect(await judge(s.model, input)).toEqual({ supported: false, problems: ['x'] });
    expect(JSON.stringify(s.sent[0].messages)).toContain('מקור-לבדיקה');
    expect(JSON.stringify(s.sent[0].messages)).toContain('תשובה-לבדיקה');
    expect(s.sent[0].system).toContain('REVIEW_REQUIRED נדרשת בדיקה ידנית');
    expect(s.sent[0].system).toContain('read-only');
  });
  test('a refusal or unreadable reply is no verdict', async () => {
    expect(await judge(replying('refusal', '').model, input)).toBeNull();
    expect(await judge(replying('end_turn', 'כן').model, input)).toBeNull();
  });
  test('is given the earlier turns of a conversation', async () => {
    const s = replying('end_turn', '{"supported":true,"problems":[]}');
    await judge(s.model, { ...input, earlier: [{ question: 'ש1', answer: 'תשובה-קודמת' }] });
    expect(JSON.stringify(s.sent[0].messages)).toContain('תשובה-קודמת');
    expect(s.sent[0].system).toContain('"earlier"');
  });
  test('calibration has four good and four bad answers, with a true and a false claim of change', () => {
    expect(CALIBRATION.map((x) => x.supported).filter(Boolean)).toHaveLength(4);
    expect(CALIBRATION).toHaveLength(8);
    expect(CALIBRATION.flatMap((x) => ('earlier' in x.input ? [x.supported] : []))).toEqual([true, false]);
  });
});
