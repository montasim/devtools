import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '../env.server';
import * as schema from './schema';

/**
 * One pooled connection per server process (reused across hot reloads in dev).
 * `prepare: false` keeps it compatible with transaction poolers such as Supabase's.
 */
const globalForDb = globalThis as unknown as { __jsonToolsSql?: ReturnType<typeof postgres> };
const sql = globalForDb.__jsonToolsSql ?? postgres(env.DATABASE_URL, { max: 5, prepare: false });
if (process.env.NODE_ENV !== 'production') globalForDb.__jsonToolsSql = sql;

export const db = drizzle(sql, { schema });
