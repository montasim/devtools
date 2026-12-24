import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';

import { findTool } from '@/lib/catalog';
import { callerOf } from '@/server/caller.server';
import { rateLimit } from '@/server/rate-limit';
import { addVisit, topTools } from '@/server/visits.server';

const KEPT = 10 * 60_000;

let ranking: { tools: string[]; until: number } | undefined;

export const countVisit = createServerFn({ method: 'POST' })
    .validator(z.string().regex(/^[a-z0-9-]{1,80}$/))
    .handler(async ({ data: tool }) => {
        if (process.env.VERCEL_ENV !== 'production' || !findTool(tool)) return;
        if (!rateLimit(`${callerOf(getRequest())}:visit`, 60, KEPT).success) return;
        try {
            await addVisit(tool);
        } catch (problem) {
            console.error('Could not count a visit', problem);
        }
    });

export const mostUsed = createServerFn({ method: 'GET' }).handler(async () => {
    if (ranking && ranking.until > Date.now()) return ranking.tools;
    let tools: string[] = [];
    try {
        tools = (await topTools()).map((row) => row.tool).filter((id) => findTool(id));
    } catch (problem) {
        console.error('Could not read the most used tools', problem);
    }
    ranking = { tools, until: Date.now() + KEPT };
    return tools;
});
