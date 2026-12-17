// Demo sign-in. The user picks an identity; role and branches always come from the database, never the request.
// In the bank this file would be replaced by single sign-on.
import { randomUUID } from 'node:crypto';
import type { FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import type { Role, User } from '../shared/types';
import { pool } from './db';
import { AppError, BadRequestError } from './errors';

export const SESSION_COOKIE = 'session';
const SESSION_HOURS = 12;

declare module 'fastify' {
  interface FastifyRequest {
    user: User | null;
  }
}

const USER_SQL = `
  select u.id, u.name, u.role, array_agg(b.branch_id order by b.branch_id) as branches
  from users u join user_branches b on b.user_id = u.id`;

export async function listDemoUsers(): Promise<User[]> {
  return (await pool.query<User>(`${USER_SQL} group by u.id order by u.id`)).rows;
}

export async function createSession(userId: string): Promise<string> {
  const id = randomUUID();
  const inserted = await pool.query(
    'insert into sessions (id, user_id) select $1, id from users where id = $2',
    [id, userId],
  );
  if (inserted.rowCount === 0) throw new BadRequestError('המשתמש אינו מוכר.');
  return id;
}

export async function getSessionUser(sessionId: string | undefined): Promise<User | null> {
  if (!sessionId) return null;
  // Compared as text, so that a malformed cookie is simply "not found".
  const found = await pool.query<User>(
    `${USER_SQL} join sessions s on s.user_id = u.id
     where s.id::text = $1 and s.created_at > now() - make_interval(hours => $2)
     group by u.id`,
    [sessionId, SESSION_HOURS],
  );
  return found.rows[0] ?? null;
}

export async function deleteSession(sessionId: string | undefined): Promise<void> {
  if (sessionId) await pool.query('delete from sessions where id::text = $1', [sessionId]);
}

/** Allows the request only for a signed-in user with one of these roles. No roles means any signed-in user. */
export function requireRole(...roles: Role[]): preHandlerAsyncHookHandler {
  return async (request) => {
    const user = await getSessionUser(request.cookies[SESSION_COOKIE]);
    if (!user) throw new AppError(401, 'יש להתחבר כדי להמשיך.');
    if (roles.length > 0 && !roles.includes(user.role)) throw new AppError(403, 'אין לך הרשאה לפעולה זו.');
    request.user = user;
  };
}

/** The user set by requireRole. */
export function currentUser(request: FastifyRequest): User {
  if (!request.user) throw new Error('Route is missing requireRole');
  return request.user;
}
