import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { pool } from '../src/server/db';
import type { User } from '../src/shared/types';

export const SAMPLE = readFileSync('data/deposits.xlsx');

export const users = {
  north: { id: 'north', name: 'n', role: 'banker', branches: ['NORTH'] },
  south: { id: 'south', name: 's', role: 'banker', branches: ['SOUTH'] },
  ops: { id: 'ops', name: 'o', role: 'ops', branches: ['NORTH', 'SOUTH'] },
  manager: { id: 'manager', name: 'm', role: 'manager', branches: ['NORTH', 'SOUTH'] },
} satisfies Record<string, User>;

/** Clears business data. Users and procedures stay. */
export async function resetDb(): Promise<void> {
  await pool.query(
    `truncate conversations, deposit_events, processing_attempts, deposits, batch_rows, batches, sessions
     restart identity cascade`,
  );
}

export async function loginAs(app: FastifyInstance, userId: string): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/api/session', payload: { userId } });
  return String(res.headers['set-cookie']).split(';')[0]!;
}
