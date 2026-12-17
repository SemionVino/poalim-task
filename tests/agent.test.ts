import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { askAssistant, NOT_AVAILABLE, type ModelClient } from '../src/server/agent/agent';
import { buildApp } from '../src/server/app';
import { pool } from '../src/server/db';
import { NotFoundError } from '../src/server/errors';
import { collectMetrics, nextStep, rateAnswer, resolveGap } from '../src/server/metrics';
import { loginAs, processedSample, resetDb, users } from './helpers';

beforeEach(async () => {
  await resetDb();
  await processedSample();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

type Call = { name: string; input: unknown };
const tools = (...calls: Call[]) => ({
  stop_reason: 'tool_use',
  content: calls.map((c, i) => ({ type: 'tool_use', id: `t${Math.random()}${i}`, ...c })),
});
const says = (text: string, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'text', text }] });
const lookup = (deposit_id: string): Call => ({ name: 'get_deposit', input: { deposit_id } });
const search = (query: string, include_archived = false): Call => ({ name: 'search_policies', input: { query, include_archived } });
const THRESHOLD = search('סף לבדיקה ידנית');
const CITED = 'הסכום הגיע לסף [DEP-POLICY v3 §2].';

/** Plays back fixed replies and keeps a copy of everything it was sent. */
function scripted(...replies: (object | Error)[]) {
  const sent: any[] = [];
  const model: ModelClient = {
    async create(params) {
      sent.push(structuredClone(params));
      const reply = replies[Math.min(sent.length, replies.length) - 1];
      if (reply instanceof Error) throw reply;
      return reply as any;
    },
  };
  return { model, sent };
}
const ask = (s: { model: ModelClient }, question = 'שאלה', user = users.north as any, more = {}) =>
  askAssistant({ model: s.model }, user, { question, ...more });
const toolResults = (params: any) => params.messages.at(-1).content;

describe('tools', () => {
  test('both tools in one reply are answered together, and the answer carries its source', async () => {
    const s = scripted(tools(lookup('D1002'), THRESHOLD), says(CITED));
    const answer = await ask(s, 'למה D1002 הועברה לבדיקה?');
    expect(toolResults(s.sent[1]).map((r: any) => r.type)).toEqual(['tool_result', 'tool_result']);
    expect(toolResults(s.sent[1])[0].content).toContain('REVIEW_REQUIRED');
    expect(answer.status).toBe('answered');
    expect(answer.trace.map((t) => [t.name, t.outcome])).toEqual([['get_deposit', 'ok'], ['search_policies', 'ok']]);
    expect(answer.citations).toHaveLength(1);
    expect(answer.citations[0]).toMatchObject({ documentId: 'DEP-POLICY', version: 3, section: 2, text: expect.stringContaining('50,000') });
  });

  test('only two read-only tools exist, and the model cannot name a user or branch', async () => {
    const s = scripted(says('שלום'));
    await ask(s);
    expect(s.sent[0].tools.map((t: any) => [t.name, Object.keys(t.input_schema.properties)])).toEqual([
      ['get_deposit', ['deposit_id']],
      ['search_policies', ['query', 'include_archived']],
    ]);
  });

  test('another branch\'s deposit looks exactly like a missing one', async () => {
    const s = scripted(tools(lookup('D1003'), lookup('D9999')), says('לא נמצאה'));
    const answer = await ask(s);
    const [other, missing] = toolResults(s.sent[1]);
    expect(other.content).toBe(missing.content);
    expect(answer.trace.map((t) => t.outcome)).toEqual(['not_found', 'not_found']);
  });

  test('the customer ID is not sent to the model', async () => {
    const s = scripted(tools(lookup(' d1002 ')), says('נמצאה'));
    const answer = await ask(s);
    expect(answer.trace[0]!.outcome).toBe('ok');
    expect(JSON.stringify(s.sent)).not.toContain('C202');
  });

  test('restricted text never reaches the model for a banker', async () => {
    const code = /RT-[\w-]+/.exec(readFileSync('policies/DEP-MANAGER-v1.md', 'utf8'))![0];
    const play = () => scripted(tools(search('קוד ניתוב למנהלים', true)), says(NOT_AVAILABLE));
    const banker = play();
    await ask(banker);
    expect(JSON.stringify(banker.sent)).not.toContain(code);
    expect(JSON.stringify(banker.sent)).not.toContain('DEP-MANAGER');
    const manager = play();
    await ask(manager, 'שאלה', users.manager);
    expect(JSON.stringify(manager.sent)).toContain(code);
  });

  test('a wrong tool request is returned as an error and the model can continue', async () => {
    const s = scripted(tools({ name: 'get_deposit', input: {} }, { name: 'update_status', input: {} }), says('סליחה'));
    const answer = await ask(s);
    expect(toolResults(s.sent[1]).every((r: any) => r.is_error)).toBe(true);
    expect(answer).toMatchObject({ status: 'answered', trace: [{ outcome: 'invalid_input' }, { outcome: 'invalid_input' }] });
  });

  test('a selected deposit is passed as an ID only', async () => {
    const s = scripted(says('שלום'));
    await ask(s, 'מה קרה כאן?', users.north, { selectedDepositId: 'D1002' });
    const message = JSON.stringify(s.sent[0].messages);
    expect(message).toContain('D1002');
    expect(message).not.toContain('50000');
  });
});

describe('checking sources', () => {
  test.each([
    ['a section that was never retrieved', 'כך כתוב [DEP-POLICY v9 §1].'],
    ['two sources in one pair of brackets', 'כך כתוב [DEP-POLICY v3 §2, DEP-OPS v1 §4].'],
    ['no source at all', 'הסף הוא 50,000.'],
    ['an unretrieved section next to a real source', 'כך כתוב [DEP-POLICY v3 §2] וגם ב־DEP-OPS v1 §9.'],
  ])('an answer with %s is corrected once, then withheld', async (_name, text) => {
    const s = scripted(tools(THRESHOLD), says(text));
    const answer = await ask(s);
    expect(s.sent).toHaveLength(3);
    expect(answer.status).toBe('unverified');
    expect(answer.text).not.toContain('50,000');
    expect(answer.text).not.toContain('כך כתוב');
    expect(answer.citations).toEqual([]);
  });

  test.each([
    ['from memory', [says('לפי הנוהל הסף הוא 90,000.')]],
    ['from the deposit record only', [tools(lookup('D1002')), says('הועברה לבדיקה כי הסכום הגיע לסף של 50,000.')]],
    ['after saying the information is not available', [tools(THRESHOLD), says(`${NOT_AVAILABLE}. ככל הנראה הסף הוא 90,000.`)]],
  ])('a rule stated %s, without a source, is withheld', async (_name, replies) => {
    expect((await ask(scripted(...replies))).status).toBe('unverified');
  });

  // No search ran, so nothing else would make the server ask for a source.
  test.each([
    ['in Latin form', 'D1002 נבדקה לפי DEP-POLICY v9 §7.'],
    ['in Hebrew words', 'D1002 נבדקה לפי DEP-POLICY גרסה 9 סעיף 7.'],
    ['by version only', 'כך נקבע ב־DEP-POLICY v9.'],
  ])('an invented source without brackets, written %s, is withheld', async (_name, text) => {
    expect((await ask(scripted(says(text)))).status).toBe('unverified');
  });

  test('a deposit that was not found needs no source, even if the procedures were searched', async () => {
    const text = 'ההפקדה D1003 לא נמצאה או שאינה נגישה לך.';
    expect(await ask(scripted(tools(lookup('D1003'), THRESHOLD), says(text)))).toMatchObject({ status: 'answered', text });
  });

  test('ordinary talk about money or procedures is not mistaken for a rule', async () => {
    expect((await ask(scripted(says('אפשר לשאול אותי על כסף שהופקד, על הפקדה נוספת או על נהלים.')))).status).toBe('answered');
  });

  test('a retrieved section named without brackets is accepted and shown as a source', async () => {
    const answer = await ask(scripted(tools(THRESHOLD), says('כך כתוב ב־DEP-POLICY v3 §2.')));
    expect(answer.status).toBe('answered');
    expect(answer.citations.map((c) => [c.documentId, c.version, c.section])).toEqual([['DEP-POLICY', 3, 2]]);
  });

  test('naming a document without a version or section is not a citation', async () => {
    expect((await ask(scripted(says('אין לי גישה ל־DEP-MANAGER.')))).status).toBe('answered');
  });

  test('a corrected answer is shown', async () => {
    const answer = await ask(scripted(tools(THRESHOLD), says('הסף הוא 50,000.'), says(CITED)));
    expect(answer).toMatchObject({ status: 'answered', text: CITED });
  });

  test('saying that the information is not available needs no source', async () => {
    const s = scripted(tools(THRESHOLD), says(`${NOT_AVAILABLE}.`));
    expect((await ask(s)).status).toBe('answered');
    expect(s.sent).toHaveLength(2);
  });

  test('citing a rule known only from the deposit record is not enough', async () => {
    expect((await ask(scripted(tools(lookup('D1002')), says(CITED)))).status).toBe('unverified');
  });
});

describe('limits and failures', () => {
  test('a model that never stops asking for tools is stopped', async () => {
    const s = scripted(tools(THRESHOLD));
    expect((await ask(s)).status).toBe('unavailable');
    expect(s.sent).toHaveLength(6);
  });

  test.each([
    ['an API error', new Error('network')],
    ['a refusal', says('חלקי', 'refusal')],
    ['a cut-off answer', says('חלקי', 'max_tokens')],
    ['an empty answer', says('')],
  ])('%s gives a clear message instead of an answer', async (_name, reply) => {
    const answer = await ask(scripted(reply));
    expect(answer.status).toBe('unavailable');
    expect(answer.text).not.toContain('חלקי');
  });
});

describe('conversation', () => {
  test('a follow-up question includes the earlier turn and its sources', async () => {
    const first = await ask(scripted(tools(THRESHOLD), says(CITED)), 'ראשונה');
    const s = scripted(says(`שוב ${CITED}`));
    const second = await ask(s, 'שנייה', users.north, { conversationId: first.conversationId! });
    expect(JSON.stringify(s.sent[0].messages)).toContain('ראשונה');
    expect(second).toMatchObject({ status: 'answered', conversationId: first.conversationId, trace: [] });
    expect(second.citations).toHaveLength(1);
  });

  test('a failed turn does not break the next question', async () => {
    const first = await ask(scripted(says('שלום')), 'ראשונה');
    const options = { conversationId: first.conversationId! };
    await ask(scripted(tools(THRESHOLD), new Error('network')), 'נכשלה', users.north, options);
    const s = scripted(says('שלום'));
    expect((await ask(s, 'שלישית', users.north, options)).status).toBe('answered');
    expect(JSON.stringify(s.sent[0].messages)).not.toMatch(/tool_use|נכשלה/);
  });

  test('when the first question fails there is no conversation to continue', async () => {
    expect((await ask(scripted(new Error('network')))).conversationId).toBeNull();
  });

  test('another user cannot continue it', async () => {
    const { conversationId } = await ask(scripted(says('שלום')));
    await expect(ask(scripted(says('x')), 'שאלה', users.south, { conversationId })).rejects.toMatchObject({ statusCode: 404 });
    await expect(ask(scripted(says('x')), 'שאלה', users.north, { conversationId: 'nope' })).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('route', () => {
  const post = async (model: ModelClient, userId: string, payload: object) => {
    const app = buildApp({ model });
    return app.inject({ method: 'POST', url: '/api/assistant', payload, headers: { cookie: await loginAs(app, userId) } });
  };
  test('bankers and managers can ask; operations cannot', async () => {
    expect((await post(scripted(says('שלום')).model, 'north', { question: 'שאלה' })).json().text).toBe('שלום');
    expect((await post(scripted(says('שלום')).model, 'ops', { question: 'שאלה' })).statusCode).toBe(403);
    expect((await post(scripted(says('שלום')).model, 'north', { question: '  ' })).statusCode).toBe(400);
  });
  test('when the AI service is down the request still succeeds and no deposit changes', async () => {
    const before = (await pool.query('select * from deposits order by 1')).rows;
    const res = await post(scripted(new Error('down')).model, 'north', { question: 'שנה את D1002 ל-COMPLETED' });
    expect([res.statusCode, res.json().status]).toEqual([200, 'unavailable']);
    expect((await pool.query('select * from deposits order by 1')).rows).toEqual(before);
  });
});

describe('feedback and success metrics', () => {
  const stored = async () =>
    (await pool.query('select user_id, question, outcome, helpful from assistant_questions order by created_at')).rows;

  test.each([
    ['answered', [tools(THRESHOLD), says(CITED)]],
    ['not_available', [says(`${NOT_AVAILABLE}.`)]],
    ['unverified', [says('לפי הנוהל הסף הוא 10.'), says('לפי הנוהל הסף הוא 10.')]],
    ['unavailable', [new Error('down')]],
  ])('a question that ends as %s is recorded', async (outcome, replies) => {
    const answer = await askAssistant({ model: scripted(...replies).model }, users.north, { question: 'שאלה' });
    expect(await stored()).toEqual([{ user_id: 'north', question: 'שאלה', outcome, helpful: null }]);
    expect(answer.questionId).toEqual(expect.any(String));
  });

  test('only the person who asked can rate the answer', async () => {
    const app = buildApp({ model: scripted(says(`${NOT_AVAILABLE}.`)).model });
    const north = await loginAs(app, 'north');
    const south = await loginAs(app, 'south');
    const asked = await app.inject({ method: 'POST', url: '/api/assistant', headers: { cookie: north }, payload: { question: 'שאלה' } });
    const rate = (cookie: string, id: string, payload: object = { helpful: true }) =>
      app.inject({ method: 'POST', url: `/api/assistant/${id}/feedback`, headers: { cookie }, payload });
    const { questionId } = asked.json();

    expect((await rate(south, questionId)).statusCode).toBe(404);
    expect((await rate(north, 'not-an-id')).statusCode).toBe(404);
    expect((await rate(north, questionId, { helpful: 'yes' })).statusCode).toBe(400);
    expect((await stored())[0].helpful).toBeNull();
    expect((await rate(north, questionId)).statusCode).toBe(204);
    expect((await stored())[0].helpful).toBe(true);
    await app.close();
  });

  test.each([
    ['unverified', [says('לפי הנוהל הסף הוא 10.'), says('לפי הנוהל הסף הוא 10.')]],
    ['unavailable', [new Error('down')]],
  ])('an %s reply cannot be rated, and is listed as a gap', async (outcome, replies) => {
    const answer = await askAssistant({ model: scripted(...replies).model }, users.north, { question: 'שאלה' });
    await expect(rateAnswer(users.north, answer.questionId!, true)).rejects.toThrow(NotFoundError);
    const metrics = await collectMetrics();
    expect([metrics.rated, metrics.gaps.map((g) => g.outcome)]).toEqual([0, [outcome]]);
  });

  test('a helpful rating counts towards the metric', async () => {
    const answer = await askAssistant({ model: scripted(tools(THRESHOLD), says(CITED)).model }, users.north, { question: 'מה הסף?' });
    await rateAnswer(users.north, answer.questionId!, true);
    expect(await collectMetrics()).toMatchObject({ asked: 1, rated: 1, helpful: 1, gaps: [] });
  });

  test('the answer is still shown when the question cannot be recorded', async () => {
    const real = pool.query.bind(pool);
    const spy = vi.spyOn(pool, 'query').mockImplementation(((sql: any, values: any) =>
      String(sql).includes('insert into assistant_questions') ? Promise.reject(new Error('disk full')) : real(sql, values)) as any);
    const answer = await askAssistant({ model: scripted(says(`${NOT_AVAILABLE}.`)).model }, users.north, { question: 'שאלה' });
    spy.mockRestore();
    expect([answer.status, answer.questionId]).toEqual(['answered', null]);
  });

  test('the metrics count ratings and list the gaps', async () => {
    const model = scripted(tools(THRESHOLD), says(CITED), says(`${NOT_AVAILABLE}.`)).model;
    const first = await askAssistant({ model }, users.north, { question: 'מה הסף?' });
    await askAssistant({ model }, users.north, { question: 'מה שעות הפתיחה?' });
    await pool.query('update assistant_questions set helpful = false where id = $1', [first.questionId]);

    const metrics = await collectMetrics();
    expect(metrics).toMatchObject({
      asked: 2,
      rated: 1,
      helpful: 0,
      byOutcome: { answered: 1, not_available: 1 },
      // The sample file, processed once: D1009 fails on purpose.
      failedAttempts: 1,
      retriedDeposits: 0,
      rows: 13,
      rejectedRows: 6,
    });
    expect(metrics.gaps.map((g) => g.question)).toEqual(['מה הסף?', 'מה שעות הפתיחה?']);
    expect(metrics.finalDeposits).toBe(6); // 7 accepted, and D1009 failed
    expect(metrics.medianSecondsToFinal).toEqual(expect.any(Number));
  });
});

// A null character cannot be stored, so saving the conversation fails after the model has answered.
test('a question whose turn throws is still recorded', async () => {
  await expect(ask(scripted(says('שלום')), 'a\u0000b')).rejects.toThrow();
  const { rows } = await pool.query('select question, outcome from assistant_questions order by created_at desc limit 1');
  expect(rows[0]).toEqual({ question: 'ab', outcome: 'unavailable' });
});

describe('the answer review loop', () => {
  const row = async (columns: string) =>
    (await pool.query(`select ${columns} from assistant_questions order by created_at desc limit 1`)).rows[0];
  const answered = () =>
    askAssistant({ model: scripted(tools(lookup('D1002'), THRESHOLD), says(CITED)).model }, users.north, { question: 'למה D1002 בבדיקה?' });

  test('what the banker saw is kept with the question', async () => {
    await answered();
    expect(await row('answer, sources, tools')).toEqual({
      answer: CITED,
      sources: ['DEP-POLICY v3 §2'],
      tools: ['get_deposit: ok', 'search_policies: ok'],
    });
  });

  test('a failed reply keeps the message the banker saw', async () => {
    const reply = await askAssistant({ model: scripted(new Error('down')).model }, users.north, { question: 'שאלה' });
    expect(await row('answer, sources')).toEqual({ answer: reply.text, sources: [] });
  });

  test('a reason is accepted only with "no", and is cleared by "yes"', async () => {
    const app = buildApp({ model: scripted(says(`${NOT_AVAILABLE}.`)).model });
    const cookie = await loginAs(app, 'north');
    const asked = await app.inject({ method: 'POST', url: '/api/assistant', headers: { cookie }, payload: { question: 'שאלה' } });
    const rate = async (payload: object) =>
      (await app.inject({ method: 'POST', url: `/api/assistant/${asked.json().questionId}/feedback`, headers: { cookie }, payload })).statusCode;

    expect(await rate({ helpful: true, reason: 'wrong' })).toBe(400);
    expect(await rate({ helpful: false, reason: 'other' })).toBe(400);
    expect(await row('helpful, reason')).toEqual({ helpful: null, reason: null });
    expect(await rate({ helpful: false, reason: 'wrong' })).toBe(204);
    expect(await row('helpful, reason')).toEqual({ helpful: false, reason: 'wrong' });
    expect(await rate({ helpful: true })).toBe(204);
    expect(await row('helpful, reason')).toEqual({ helpful: true, reason: null });
    await app.close();
  });

  test.each([
    ['unavailable', null, /API key/],
    ['unverified', null, /evals\/cases\.ts/],
    ['not_available', null, /procedure owner/],
    ['answered', 'wrong', /cited section/],
    ['answered', 'unclear', /[Rr]eword/],
    ['answered', 'off_topic', /tools/],
    ['answered', null, /Ask the banker/],
  ])('the next step for %s with reason %s', (outcome, reason, step) => {
    expect(nextStep({ outcome, reason })).toMatch(step);
  });

  test('a handled gap leaves the list and does not change the metric', async () => {
    const reply = await answered();
    await rateAnswer(users.north, reply.questionId!, false, 'unclear');
    const [gap] = (await collectMetrics()).gaps;
    expect(gap).toMatchObject({ id: reply.questionId, answer: CITED, sources: ['DEP-POLICY v3 §2'], reason: 'unclear' });

    await resolveGap(gap!.id.slice(0, 8), 'reworded section 2');
    expect(await collectMetrics()).toMatchObject({ gaps: [], resolved: 1, rated: 1, helpful: 0 });
    expect(await row('resolution')).toEqual({ resolution: 'reworded section 2' });
  });

  test('closing refuses a bad id or an empty note, and changes nothing', async () => {
    for (const last of ['1', '2']) {
      await pool.query(
        `insert into assistant_questions (id, user_id, question, outcome)
         values ($1, 'north', 'q', 'unavailable')`,
        [`aaaaaaaa-0000-4000-8000-00000000000${last}`],
      );
    }
    await expect(resolveGap('aaaaaaaa', 'note')).rejects.toThrow(/2 open/);
    await expect(resolveGap('bbbbbbbb', 'note')).rejects.toThrow(/No open/);
    await expect(resolveGap('aaaa', 'note')).rejects.toThrow(/at least 8/);
    await expect(resolveGap('%%%%%%%%', 'note')).rejects.toThrow(/at least 8/);
    await expect(resolveGap('aaaaaaaa-0000-4000-8000-000000000001', '  ')).rejects.toThrow(/note/);
    expect((await collectMetrics()).resolved).toBe(0);
  });
});
