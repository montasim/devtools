import { desc, gte, sql } from 'drizzle-orm';

import { db } from '@/server/db/client.server';
import { toolVisits } from '@/server/db/schema';

const DAYS = 30;
const LEAST_VISITS = 5;
const SHOWN = 20;

const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

export const addVisit = (tool: string, now = Date.now()) =>
    db()
        .insert(toolVisits)
        .values({ tool, day: dayOf(now), visits: 1 })
        .onConflictDoUpdate({
            target: [toolVisits.tool, toolVisits.day],
            set: { visits: sql`${toolVisits.visits} + 1` },
        });

export const topTools = (now = Date.now()) => {
    const total = sql<number>`sum(${toolVisits.visits})`;
    return db()
        .select({ tool: toolVisits.tool })
        .from(toolVisits)
        .where(gte(toolVisits.day, dayOf(now - DAYS * 86_400_000)))
        .groupBy(toolVisits.tool)
        .having(gte(total, LEAST_VISITS))
        .orderBy(desc(total), toolVisits.tool)
        .limit(SHOWN);
};

console.assert(dayOf(0) === '1970-01-01', 'visits are kept per UTC day');
