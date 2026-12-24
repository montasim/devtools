import { createHash } from 'node:crypto';

import { lte, sql } from 'drizzle-orm';

import { db } from '@/server/db/client.server';
import { rateLimits } from '@/server/db/schema';
import { rateLimit, type RateLimit } from '@/server/rate-limit';

const PATIENCE_MS = 1500;
const REST_MS = 30_000;
const SWEEP_EVERY_MS = 10 * 60_000;

let restUntil = 0;
let sweptAt = 0;

const hidden = (key: string) => createHash('sha256').update(key).digest('base64url');

function sweep(now: number) {
    if (now - sweptAt < SWEEP_EVERY_MS) return;
    sweptAt = now;
    void db()
        .delete(rateLimits)
        .where(lte(rateLimits.resetAt, new Date(now)))
        .catch(() => undefined);
}

async function count(key: string, limit: number, windowMs: number): Promise<RateLimit> {
    const now = new Date();
    const ends = new Date(now.getTime() + windowMs);
    const over = sql`${rateLimits.resetAt} <= ${now.toISOString()}::timestamptz`;
    const [row] = await db()
        .insert(rateLimits)
        .values({ key: hidden(key), count: 1, resetAt: ends })
        .onConflictDoUpdate({
            target: rateLimits.key,
            set: {
                count: sql`case when ${over} then 1 else ${rateLimits.count} + 1 end`,
                resetAt: sql`case when ${over} then ${ends.toISOString()}::timestamptz else ${rateLimits.resetAt} end`,
            },
        })
        .returning();
    if (!row) throw new Error('The limit was not counted');
    return {
        success: row.count <= limit,
        remaining: Math.max(0, limit - row.count),
        resetAt: row.resetAt.getTime(),
    };
}

export async function sharedLimit(
    key: string,
    limit: number,
    windowMs: number,
): Promise<RateLimit> {
    const here = rateLimit(key, limit, windowMs);
    const now = Date.now();
    if (!here.success || now < restUntil) return here;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        const late = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error('The database is slow')), PATIENCE_MS);
        });
        const shared = await Promise.race([count(key, limit, windowMs), late]);
        sweep(now);
        return shared;
    } catch (problem) {
        restUntil = now + REST_MS;
        console.error('Limits are counted on this server only for now', problem);
        return here;
    } finally {
        clearTimeout(timer);
    }
}
