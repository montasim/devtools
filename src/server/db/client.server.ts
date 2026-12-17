import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '@/server/env.server';
import * as schema from '@/server/db/schema';

const shared = globalThis as unknown as { devtoolsSql?: ReturnType<typeof postgres> };

export function db() {
    shared.devtoolsSql ??= postgres(env().DATABASE_URL, { max: 5, prepare: false });
    return drizzle(shared.devtoolsSql, { schema });
}
