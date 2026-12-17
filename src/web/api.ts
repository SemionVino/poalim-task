import type { AssistantAnswer, BatchRow, BatchSummary, DepositDetails, DepositListItem, DepositStatus, FeedbackReason, User } from '../shared/types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(method: string, url: string, body?: object | FormData): Promise<T> {
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'אין חיבור לשרת. כדאי לבדוק שהוא פועל ולנסות שוב.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.message ?? 'השרת אינו זמין כרגע. אפשר לנסות שוב.');
  return data;
}

export const errorText = (err: unknown): string => (err instanceof ApiError ? err.message : 'אירעה שגיאה לא צפויה.');

export const api = {
  demoUsers: () => call<User[]>('GET', '/api/demo-users'),
  session: () => call<User>('GET', '/api/session'),
  signIn: (userId: string) => call<User>('POST', '/api/session', { userId }),
  signOut: () => call<void>('DELETE', '/api/session'),
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return call<BatchSummary>('POST', '/api/batches', form);
  },
  batches: () => call<BatchSummary[]>('GET', '/api/batches'),
  batch: (id: number) => call<{ batch: BatchSummary; rows: BatchRow[] }>('GET', `/api/batches/${id}`),
  startBatch: (id: number) => call<{ queued: number; alreadyHandled: number }>('POST', `/api/batches/${id}/start`, {}),
  deposits: (filter: { batchId?: number; status?: DepositStatus; q?: string }) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filter)) if (value) query.set(key, String(value));
    return call<DepositListItem[]>('GET', `/api/deposits?${query}`);
  },
  deposit: (id: string) => call<DepositDetails>('GET', `/api/deposits/${encodeURIComponent(id)}`),
  retry: (id: string, afterAttempt: number) =>
    call<{ queued: number }>('POST', `/api/deposits/${encodeURIComponent(id)}/retry`, { afterAttempt }),
  ask: (input: { question: string; conversationId?: string; selectedDepositId?: string }) =>
    call<AssistantAnswer>('POST', '/api/assistant', input),
  rate: (questionId: string, helpful: boolean, reason?: FeedbackReason) =>
    call<void>('POST', `/api/assistant/${questionId}/feedback`, { helpful, reason }),
};
