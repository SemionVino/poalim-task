import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { z } from 'zod';
import { askAssistant, claudeClient, type ModelClient } from './agent/agent';
import { createSession, currentUser, deleteSession, getSessionUser, listDemoUsers, requireRole, SESSION_COOKIE } from './auth';
import { DEPOSIT_STATUSES, FEEDBACK_REASONS } from '../shared/types';
import { getDeposit, listDeposits } from './deposits';
import { AppError, BadRequestError, NotFoundError } from './errors';
import { getBatch, getBatchRows, ingestWorkbook, listBatches } from './intake/intake';
import { rateAnswer } from './metrics';
import { retryDeposit, startBatch } from './processing/processing';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const positiveInt = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const batchParams = z.object({ id: positiveInt });
const depositParams = z.object({ id: z.string().min(1).max(100) });
const depositQuery = z.object({
  status: z.enum(DEPOSIT_STATUSES).optional(),
  q: z.string().max(100).optional(),
  batchId: positiveInt.optional(),
});
const retryBody = z.object({ afterAttempt: z.number().int().positive().max(1_000_000) });

const feedbackBody = z
  .object({ helpful: z.boolean(), reason: z.enum(FEEDBACK_REASONS).optional() })
  .refine((body) => !body.helpful || !body.reason);

function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestError('הבקשה אינה תקינה.');
  return result.data;
}

const assistantBody = z.object({
  question: z.string().trim().min(1).max(2000),
  conversationId: z.string().max(100).optional(),
  selectedDepositId: z.string().max(100).optional(),
});

export function buildApp(deps: { logger?: boolean; model?: ModelClient } = {}): FastifyInstance {
  const model = deps.model ?? claudeClient();
  const app = Fastify({ logger: deps.logger ?? false });
  app.register(cookie);
  app.register(multipart, { limits: { files: 1, fileSize: MAX_UPLOAD_BYTES } });
  app.decorateRequest('user', null);

  app.setErrorHandler((err: FastifyError | AppError, request, reply) => {
    if (err instanceof AppError) return reply.status(err.statusCode).send({ message: err.message });
    if (err.statusCode === 413) return reply.status(413).send({ message: 'הקובץ גדול מדי. הגודל המרבי הוא 5MB.' });
    if (err.statusCode && err.statusCode < 500) {
      return reply.status(err.statusCode).send({ message: 'הבקשה אינה תקינה.' });
    }
    request.log.error(err);
    return reply.status(500).send({ message: 'אירעה שגיאה בשרת. אפשר לנסות שוב.' });
  });
  app.setNotFoundHandler((_request, reply) => reply.status(404).send({ message: 'הכתובת לא נמצאה.' }));

  app.get('/api/demo-users', listDemoUsers);

  app.post('/api/session', async (request, reply) => {
    const { userId } = parse(z.object({ userId: z.string() }), request.body);
    const id = await createSession(userId);
    reply.setCookie(SESSION_COOKIE, id, { path: '/', httpOnly: true, sameSite: 'strict' });
    return getSessionUser(id);
  });
  app.get('/api/session', { preHandler: requireRole() }, async (request) => currentUser(request));
  app.delete('/api/session', async (request, reply) => {
    await deleteSession(request.cookies[SESSION_COOKIE]);
    return reply.clearCookie(SESSION_COOKIE, { path: '/' }).status(204).send();
  });

  app.post('/api/batches', { preHandler: requireRole('ops') }, async (request) => {
    const file = await request.file();
    if (!file) throw new BadRequestError('לא צורף קובץ.');
    return ingestWorkbook(currentUser(request), file.filename, await file.toBuffer());
  });
  app.get('/api/batches', { preHandler: requireRole() }, async (request) => listBatches(currentUser(request)));
  app.get('/api/batches/:id', { preHandler: requireRole() }, async (request) => {
    const { id } = parse(batchParams, request.params);
    const user = currentUser(request);
    return { batch: await getBatch(user, id), rows: await getBatchRows(user, id) };
  });

  app.post('/api/batches/:id/start', { preHandler: requireRole('banker') }, async (request) =>
    startBatch(currentUser(request), parse(batchParams, request.params).id),
  );

  app.get('/api/deposits', { preHandler: requireRole('banker', 'manager') }, async (request) =>
    listDeposits(currentUser(request), parse(depositQuery, request.query)),
  );
  app.get('/api/deposits/:id', { preHandler: requireRole('banker', 'manager') }, async (request) => {
    const deposit = await getDeposit(currentUser(request), parse(depositParams, request.params).id);
    if (!deposit) throw new NotFoundError();
    return deposit;
  });
  app.post('/api/deposits/:id/retry', { preHandler: requireRole('banker') }, async (request) =>
    retryDeposit(currentUser(request), parse(depositParams, request.params).id, parse(retryBody, request.body).afterAttempt),
  );

  app.post('/api/assistant', { preHandler: requireRole('banker', 'manager') }, async (request) =>
    askAssistant({ model }, currentUser(request), parse(assistantBody, request.body)),
  );

  app.post('/api/assistant/:id/feedback', { preHandler: requireRole('banker', 'manager') }, async (request, reply) => {
    const { id } = parse(z.object({ id: z.string().max(100) }), request.params);
    const { helpful, reason } = parse(feedbackBody, request.body);
    await rateAnswer(currentUser(request), id, helpful, reason);
    return reply.status(204).send();
  });

  return app;
}
