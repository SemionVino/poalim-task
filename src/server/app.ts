import cookie from '@fastify/cookie';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { z } from 'zod';
import { createSession, currentUser, deleteSession, getSessionUser, listDemoUsers, requireRole, SESSION_COOKIE } from './auth';
import { AppError, BadRequestError } from './errors';

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestError('הבקשה אינה תקינה.');
  return result.data;
}

export function buildApp(deps: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? false });
  app.register(cookie);
  app.decorateRequest('user', null);

  app.setErrorHandler((err: FastifyError | AppError, request, reply) => {
    if (err instanceof AppError) return reply.status(err.statusCode).send({ message: err.message });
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

  return app;
}
