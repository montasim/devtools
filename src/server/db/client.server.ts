import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '@/server/env.server';
import * as schema from '@/server/db/schema';

const shared = globalThis as unknown as { devtoolsSql?: ReturnType<typeof postgres> };

export function db() {
    const address = env().DATABASE_URL;
    shared.devtoolsSql ??= postgres(address, {
        max: Number(new URL(address).searchParams.get('max') ?? 5),
        prepare: false,
        connect_timeout: 5,
    });
    return drizzle(shared.devtoolsSql, { schema });
}
