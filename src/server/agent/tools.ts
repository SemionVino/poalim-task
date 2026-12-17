// The only two things the assistant can do. Both read. The user comes from the session, never from the model.
import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { PolicyHit, PolicyRef, ToolTrace, User } from '../../shared/types';
import { getDeposit } from '../deposits';
import { searchPolicies } from '../policies/policies';

export const TOOLS: Anthropic.Beta.Messages.BetaTool[] = [
  {
    name: 'get_deposit',
    description:
      'Reads the current state of one deposit: status, amount, currency, branch, the reason for the decision and a reference to the rule behind it. Returns not_found if it does not exist or this user may not see it.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: { deposit_id: { type: 'string', description: 'For example D1002' } },
      required: ['deposit_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_policies',
    description:
      'Searches the Hebrew bank procedures this user may read and returns matching sections with document, version and section. It matches words, so use Hebrew key words rather than a full sentence.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Hebrew key words, for example: סף לבדיקה ידנית' },
        include_archived: { type: 'boolean', description: 'True only for questions about earlier versions' },
      },
      required: ['query', 'include_archived'],
      additionalProperties: false,
    },
  },
];

const depositInput = z.strictObject({ deposit_id: z.string().min(1).max(100) });
const searchInput = z.strictObject({ query: z.string().max(500), include_archived: z.boolean() });

export const formatRef = (ref: PolicyRef): string => `${ref.documentId} v${ref.version} §${ref.section}`;

export interface ToolOutcome {
  content: string;
  isError: boolean;
  trace: ToolTrace;
  hits: PolicyHit[];
}

export async function runTool(user: User, name: string, input: unknown): Promise<ToolOutcome> {
  const reply = (outcome: ToolTrace['outcome'], summary: string, result: unknown, hits: PolicyHit[] = []): ToolOutcome => ({
    content: JSON.stringify(result),
    isError: outcome === 'invalid_input',
    trace: { name, input, outcome, summary },
    hits,
  });

  if (name === 'get_deposit') {
    const parsed = depositInput.safeParse(input);
    if (!parsed.success) return reply('invalid_input', 'קלט לא תקין', { error: 'deposit_id is required' });
    const deposit = await getDeposit(user, parsed.data.deposit_id);
    if (!deposit) {
      return reply('not_found', 'לא נמצאה או אינה נגישה', { error: 'not_found', message: 'Not found or not accessible to this user' });
    }
    // Only the fields needed for an answer. The customer ID stays out.
    return reply('ok', `${deposit.depositId}: ${deposit.status}`, {
      deposit_id: deposit.depositId,
      branch: deposit.branchId,
      amount: deposit.amount,
      currency: deposit.currency,
      received_date: deposit.receivedDate,
      status: deposit.status,
      waiting_in_queue: deposit.queued,
      attempts: deposit.attempts.length,
      decision_reason: deposit.decision?.reasonText ?? null,
      rule_reference: deposit.decision?.policy ? formatRef(deposit.decision.policy) : null,
      updated_at: deposit.updatedAt,
    });
  }

  if (name === 'search_policies') {
    const parsed = searchInput.safeParse(input);
    if (!parsed.success) return reply('invalid_input', 'קלט לא תקין', { error: 'query and include_archived are required' });
    const hits = await searchPolicies(user, parsed.data.query, { includeArchived: parsed.data.include_archived });
    if (hits.length === 0) return reply('no_results', 'לא נמצאו סעיפים', { results: [] });
    const results = hits.map((hit) => ({
      citation: `[${formatRef(hit)}]`,
      title: hit.title,
      heading: hit.heading,
      status: hit.status,
      valid_from: hit.validFrom,
      valid_to: hit.validTo,
      text: hit.text,
    }));
    return reply('ok', hits.map(formatRef).join(', '), { results }, hits);
  }

  return reply('invalid_input', 'כלי לא מוכר', { error: `Unknown tool ${name}` });
}
