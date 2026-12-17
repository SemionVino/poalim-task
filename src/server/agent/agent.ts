// The assistant: ask the model, run the tools it requests, return the results, repeat until it answers.
// The answer is shown only if every source it cites was really retrieved.
import Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import type { AssistantAnswer, PolicyHit, ToolTrace, User } from '../../shared/types';
import { pool } from '../db';
import { AppError, NotFoundError } from '../errors';
import { CORRECTION, NOT_AVAILABLE, SYSTEM_PROMPT } from './prompt';
import { formatRef, runTool, TOOLS } from './tools';

export { NOT_AVAILABLE };

type Params = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
type Message = Anthropic.Beta.Messages.BetaMessageParam;

/** The one call we need from the AI service. Tests replace it with fixed replies. */
export interface ModelClient {
  create(params: Params): Promise<Anthropic.Beta.Messages.BetaMessage>;
}

const MAX_MODEL_CALLS = 6;
const TIMEOUT_MS = 60_000;
const UNVERIFIED = 'לא ניתן היה לאמת את המקורות של התשובה, ולכן היא אינה מוצגת. אפשר לנסח את השאלה מחדש.';
const UNAVAILABLE = 'העוזר אינו זמין כרגע. שאר המערכת ממשיכה לפעול כרגיל.';

export function claudeClient(): ModelClient {
  let client: Anthropic | undefined;
  // Created on first use, so the system starts and works without access to the AI service.
  return { create: (params) => (client ??= new Anthropic({ timeout: TIMEOUT_MS })).beta.messages.create(params) };
}

const request = (messages: Message[]): Params => ({
  model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
  max_tokens: 16_000,
  output_config: { effort: 'medium' },
  // If the model's safety filter declines by mistake, the service retries on another model.
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: 'default',
  system: SYSTEM_PROMPT,
  tools: TOOLS,
  messages,
});

// Wording that states a rule: "according to the procedure", "the procedure requires", or "the threshold".
const STATES_A_RULE =
  /(לפי|על פי|בהתאם ל)\s*ה?נו?הל|הנוהל (קובע|מגדיר|מחייב|מתיר|אוסר)|(?<![א-ת])[והבלמש]{0,3}סף(?![א-ת])/;

/** Whether an answer without citations should have had one. */
function needsSource(text: string, turn: ToolTrace[]): boolean {
  if (STATES_A_RULE.test(text)) return true;
  if (text.includes(NOT_AVAILABLE)) return false;
  const usedProcedures = turn.some((t) => t.name === 'search_policies' && t.outcome === 'ok');
  const depositMissing = turn.some((t) => t.outcome === 'not_found');
  return usedProcedures && !depositMissing;
}

// A document named in running text, with an optional version and section: "DEP-OPS v1 §4" or "DEP-OPS גרסה 1 סעיף 4".
const REFERENCE = /(DEP-[A-Z]+)(?:[\s,]*(?:v|גרסה\s*)(\d+))?(?:[\s,]*(?:§|סעיף\s*)(\d+))?/g;

/** Returns the cited sections, or null if the answer's sources do not hold up. */
function checkSources(text: string, known: PolicyHit[], turn: ToolTrace[]): PolicyHit[] | null {
  const cited = new Map<string, PolicyHit>();
  // Any brackets that mention a document must be exactly one retrieved source.
  for (const [brackets] of text.matchAll(/\[[^\]]*DEP-[^\]]*\]/g)) {
    const source = known.find((hit) => `[${formatRef(hit)}]` === brackets);
    if (!source) return null;
    cited.set(brackets, source);
  }
  // Without brackets too, a version or a section must be one that was retrieved. A name alone claims nothing.
  for (const [, documentId, version, section] of text.matchAll(REFERENCE)) {
    if (!version && !section) continue;
    const source = known.find(
      (hit) =>
        hit.documentId === documentId &&
        (!version || hit.version === Number(version)) &&
        (!section || hit.section === Number(section)),
    );
    if (!source) return null;
    if (section) cited.set(`[${formatRef(source)}]`, source);
  }
  if (cited.size === 0 && needsSource(text, turn)) return null;
  return [...cited.values()];
}

interface Conversation {
  messages: Message[];
  hits: PolicyHit[];
  trace: ToolTrace[];
}

async function loadConversation(user: User, id: string | undefined): Promise<Conversation> {
  if (!id) return { messages: [], hits: [], trace: [] };
  const { rows } = await pool.query<Conversation>(
    'select messages, hits, trace from conversations where id::text = $1 and user_id = $2',
    [id, user.id],
  );
  if (!rows[0]) throw new NotFoundError();
  return rows[0];
}

async function answerQuestion(
  deps: { model: ModelClient },
  user: User,
  input: { question: string; conversationId?: string; selectedDepositId?: string },
): Promise<Omit<AssistantAnswer, 'questionId'>> {
  // Everything below works on this copy. It is saved only after a complete answer,
  // so a turn that broke in the middle cannot damage the next question.
  const { messages, hits, trace: earlierTrace } = await loadConversation(user, input.conversationId);
  const conversationId = input.conversationId ?? randomUUID();
  const trace: ToolTrace[] = [];
  const stop = (status: 'unverified' | 'unavailable', why: string): Omit<AssistantAnswer, 'questionId'> => {
    console.error(`Assistant ${status}: ${why}`, JSON.stringify(trace.map((t) => [t.name, t.outcome])));
    return {
      conversationId: input.conversationId ?? null,
      status,
      text: status === 'unverified' ? UNVERIFIED : UNAVAILABLE,
      citations: [],
      trace,
    };
  };

  const selected = input.selectedDepositId ? `\n\n(ההפקדה שנבחרה במסך: ${input.selectedDepositId})` : '';
  messages.push({ role: 'user', content: input.question + selected });
  let corrected = false;

  for (let call = 1; call <= MAX_MODEL_CALLS; call++) {
    let reply: Anthropic.Beta.Messages.BetaMessage;
    try {
      reply = await deps.model.create(request(messages));
    } catch (err) {
      const status = err instanceof Anthropic.APIError ? ` ${err.status}` : '';
      return stop('unavailable', `${(err as Error).constructor.name}${status}`);
    }
    messages.push({ role: 'assistant', content: reply.content });

    if (reply.stop_reason === 'tool_use') {
      const results: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = [];
      for (const block of reply.content) {
        if (block.type !== 'tool_use') continue;
        const result = await runTool(user, block.name, block.input);
        trace.push(result.trace);
        for (const hit of result.hits) {
          if (!hits.some((known) => formatRef(known) === formatRef(hit))) hits.push(hit);
        }
        results.push({ type: 'tool_result', tool_use_id: block.id, content: result.content, is_error: result.isError });
      }
      messages.push({ role: 'user', content: results });
      continue;
    }

    if (reply.stop_reason !== 'end_turn') return stop('unavailable', `stop reason ${reply.stop_reason}`);
    const text = reply.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('').trim();
    if (text === '') return stop('unavailable', 'empty answer');

    const citations = checkSources(text, hits, trace);
    if (citations) {
      await pool.query(
        `insert into conversations (id, user_id, messages, hits, trace) values ($1, $2, $3, $4, $5)
         on conflict (id) do update
         set messages = excluded.messages, hits = excluded.hits, trace = excluded.trace, updated_at = now()`,
        [conversationId, user.id, JSON.stringify(messages), JSON.stringify(hits), JSON.stringify([...earlierTrace, ...trace])],
      );
      return { conversationId, status: 'answered', text, citations, trace };
    }
    if (corrected) return stop('unverified', 'sources could not be verified');
    corrected = true;
    messages.push({ role: 'user', content: CORRECTION });
  }
  return stop('unavailable', `no answer after ${MAX_MODEL_CALLS} model calls`);
}

async function recordQuestion(
  userId: string,
  question: string,
  outcome: string,
  shown?: Pick<AssistantAnswer, 'text' | 'citations' | 'trace'>,
): Promise<string | null> {
  const id = randomUUID();
  try {
    // PostgreSQL text cannot hold a null character, and such a question must be recorded too.
    await pool.query(
      `insert into assistant_questions (id, user_id, question, outcome, answer, sources, tools)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        userId,
        question.replaceAll('\u0000', ''),
        outcome,
        shown?.text.replaceAll('\u0000', '') ?? null,
        shown?.citations.map(formatRef) ?? [],
        shown?.trace.map((t) => `${t.name}: ${t.outcome}`) ?? [],
      ],
    );
    return id;
  } catch (err) {
    console.error('Could not record the question:', (err as Error).message);
    return null;
  }
}

/** Every question is recorded with how it ended, so that the ones that fail are seen too. */
export async function askAssistant(...args: Parameters<typeof answerQuestion>): Promise<AssistantAnswer> {
  const [, user, input] = args;
  let answer: Awaited<ReturnType<typeof answerQuestion>>;
  try {
    answer = await answerQuestion(...args);
  } catch (err) {
    // An expected refusal, such as an unknown conversation, is not a question the assistant failed to answer.
    if (!(err instanceof AppError)) await recordQuestion(user.id, input.question, 'unavailable');
    throw err;
  }
  const outcome = answer.status === 'answered' && answer.text.includes(NOT_AVAILABLE) ? 'not_available' : answer.status;
  return { ...answer, questionId: await recordQuestion(user.id, input.question, outcome, answer) };
}
