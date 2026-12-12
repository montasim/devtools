import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/server/db/client.server';
import { gamePlays } from '@/server/db/schema';
import { rateLimit } from '@/server/rate-limit';

import { GAMES } from './games';

const gameId = z.object({ game: z.enum(GAMES.map(({ id }) => id) as [string, ...string[]]) });

/** Plays per game id; empty when the counts can't be read (the page then shows none). */
export const getPlays = createServerFn({ method: 'GET' }).handler(async () => {
    try {
        const rows = await db.select().from(gamePlays);
        return Object.fromEntries(rows.map((row) => [row.game, row.plays])) as Record<
            string,
            number
        >;
    } catch {
        return {} as Record<string, number>;
    }
});

/** Counts one play; a visitor counts once per game every ten minutes. */
export const countPlay = createServerFn({ method: 'POST' })
    .validator(gameId)
    .handler(async ({ data }) => {
        const address =
            getRequest().headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
        if (!rateLimit(`${address}:play:${data.game}`, { limit: 1, windowMs: 10 * 60_000 }).success)
            return { counted: false };
        try {
            await db
                .insert(gamePlays)
                .values({ game: data.game, plays: 1 })
                .onConflictDoUpdate({
                    target: gamePlays.game,
                    set: { plays: sql`${gamePlays.plays} + 1` },
                });
            return { counted: true };
        } catch {
            return { counted: false };
        }
    });
