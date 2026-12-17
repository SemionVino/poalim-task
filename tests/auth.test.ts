import { beforeEach, expect, test } from 'vitest';
import { buildApp } from '../src/server/app';
import { resetDb } from './helpers';

const app = buildApp();
beforeEach(resetDb);

const login = (payload: object) => app.inject({ method: 'POST', url: '/api/session', payload });

test('a request without a session is rejected', async () => {
  expect((await app.inject('/api/session')).statusCode).toBe(401);
});

test('signing in sets a protected cookie and the server supplies role and branches', async () => {
  const res = await login({ userId: 'north' });
  const cookie = String(res.headers['set-cookie']);
  expect(cookie).toContain('HttpOnly');
  expect(cookie).toContain('SameSite=Strict');

  const session = await app.inject({ url: '/api/session', headers: { cookie: cookie.split(';')[0]! } });
  expect(session.json()).toMatchObject({ id: 'north', role: 'banker', branches: ['NORTH'] });
});

test('a role sent by the browser is ignored', async () => {
  expect((await login({ userId: 'north', role: 'manager' })).json().role).toBe('banker');
});

test('an unknown user cannot sign in', async () => {
  expect((await login({ userId: 'nobody' })).statusCode).toBe(400);
});

test.each(['not-a-session', '3f0e1d52-6a51-4c8e-9d1c-0a2b4c6d8e0f'])('invented cookie %s is rejected', async (id) => {
  const res = await app.inject({ url: '/api/session', headers: { cookie: `session=${id}` } });
  expect(res.statusCode).toBe(401);
});

test('signing out ends the session on the server', async () => {
  const cookie = String((await login({ userId: 'north' })).headers['set-cookie']).split(';')[0]!;
  await app.inject({ method: 'DELETE', url: '/api/session', headers: { cookie } });
  expect((await app.inject({ url: '/api/session', headers: { cookie } })).statusCode).toBe(401);
});
