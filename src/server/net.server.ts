import { z } from 'zod';

import { env } from '@/server/env.server';
import { safeRequest } from '@/server/net-fetch.server';
import { checkTls } from '@/server/net-tls.server';
import { sharedLimit } from '@/server/shared-limit.server';
import { clearInbox, newInbox, readInbox } from '@/server/webhooks.server';
import { ToolError } from '@/tools/define';
import { setNetCaller, type NetJob, type WebhookInbox } from '@/tools/dev-net/caller';

const PER_MINUTE = 60;
const ALL_PER_MINUTE = 1200;
const NEW_INBOXES = 20;

const pair = z.tuple([z.string().min(1).max(200), z.string().max(8000)]);
const inboxId = z.string().regex(/^[0-9a-f]{32}$/);

export const jobSchema = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal('request'),
        method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']),
        url: z.string().min(1).max(8000),
        headers: z.array(pair).max(60),
        body: z.string().max(1_000_000).optional(),
        follow: z.boolean(),
        base64: z.boolean().optional(),
    }),
    z.object({
        kind: z.literal('tls'),
        host: z.string().min(1).max(253),
        port: z.number().int().min(1).max(65535),
    }),
    z.object({ kind: z.literal('webhook-new') }),
    z.object({ kind: z.literal('webhook-list'), id: inboxId }),
    z.object({ kind: z.literal('webhook-clear'), id: inboxId }),
]);

async function inboxView(id: string, origin: string): Promise<WebhookInbox> {
    const inbox = await readInbox(id);
    return {
        id,
        url: `${origin}/api/webhook/${id}`,
        expires: inbox.expires.toISOString(),
        requests: inbox.requests,
    };
}

const wait = (resetAt: number) =>
    `Wait ${Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))} seconds, then try again.`;

async function checkRate(kind: NetJob['kind'], who?: string) {
    const all = await sharedLimit('net:all', ALL_PER_MINUTE, 60_000);
    if (!all.success) throw new ToolError('DevTools is busy', wait(all.resetAt));
    if (who === undefined) return;
    const limit =
        kind === 'webhook-new'
            ? await sharedLimit(`net:hook:${who}`, NEW_INBOXES, 60 * 60_000)
            : await sharedLimit(
                  kind === 'webhook-list' ? `net:list:${who}` : `net:${who}`,
                  PER_MINUTE,
                  60_000,
              );
    if (!limit.success) throw new ToolError('Too many requests for now', wait(limit.resetAt));
}

export async function runNet(
    job: NetJob,
    { who, origin, signal }: { who?: string; origin: string; signal?: AbortSignal },
) {
    await checkRate(job.kind, who);
    if (job.kind === 'request') return safeRequest(job, signal);
    if (job.kind === 'tls') return checkTls(job.host, job.port);
    if (job.kind === 'webhook-new') return inboxView(await newInbox(), origin);
    if (job.kind === 'webhook-clear') await clearInbox(job.id);
    return inboxView(job.id, origin);
}

setNetCaller((job, signal) => {
    const checked = jobSchema.safeParse(job);
    if (!checked.success)
        throw new ToolError(
            'Can’t send this',
            checked.error.issues[0]?.message ?? 'Check the options.',
        );
    return runNet(checked.data, { origin: new URL(env().BASE_URL).origin, signal });
});
