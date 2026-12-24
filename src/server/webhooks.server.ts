import { randomBytes, randomUUID } from 'node:crypto';

import { and, desc, eq, gt, inArray, lte } from 'drizzle-orm';

import { HOOK_LIMITS } from '@/lib/webhook-limits';
import { db } from '@/server/db/client.server';
import { hookInboxes, hookRequests } from '@/server/db/schema';
import { sharedLimit } from '@/server/shared-limit.server';
import { ToolError } from '@/tools/define';
import type { CaughtRequest, Pair } from '@/tools/dev-net/caller';

const MAX_INBOXES = 1000;
const MAX_REQUESTS = 20_000;
const MAX_HEADER_BYTES = 16_000;

const sweep = () => db().delete(hookInboxes).where(lte(hookInboxes.expiresAt, new Date()));

const live = (id: string) => and(eq(hookInboxes.id, id), gt(hookInboxes.expiresAt, new Date()));

export async function newInbox() {
    await sweep();
    if ((await db().$count(hookInboxes)) >= MAX_INBOXES)
        throw new ToolError(
            'Every inbox is in use',
            'The server keeps a limited number of inboxes. Try again in a few minutes.',
        );
    const id = randomBytes(16).toString('hex');
    await db()
        .insert(hookInboxes)
        .values({ id, expiresAt: new Date(Date.now() + HOOK_LIMITS.hours * 3_600_000) });
    return id;
}

const newestIn = (id: string) =>
    db()
        .select({ id: hookRequests.id, request: hookRequests.request })
        .from(hookRequests)
        .where(eq(hookRequests.inbox, id))
        .orderBy(desc(hookRequests.caughtAt));

export async function readInbox(id: string) {
    const [inbox] = await db().select().from(hookInboxes).where(live(id));
    if (!inbox)
        throw new ToolError(
            'This inbox is gone',
            `Inboxes last ${HOOK_LIMITS.hours} hours. Make a new address.`,
        );
    const rows = await newestIn(id).limit(HOOK_LIMITS.requests);
    return { expires: inbox.expiresAt, requests: rows.map((row) => row.request) };
}

export async function clearInbox(id: string) {
    await db().delete(hookRequests).where(eq(hookRequests.inbox, id));
}

async function readBody(request: Request) {
    const reader = request.body?.getReader();
    if (!reader) return { bytes: new Uint8Array(), size: 0 };
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        parts.push(value);
        if (size > HOOK_LIMITS.bodyBytes) {
            await reader.cancel();
            break;
        }
    }
    return { bytes: Buffer.concat(parts).subarray(0, HOOK_LIMITS.bodyBytes), size };
}

const answer = (status: number, text: string) =>
    new Response(text, {
        status,
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-store',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': '*',
            'Access-Control-Allow-Headers': '*',
        },
    });

function headersOf(request: Request) {
    let size = 0;
    return [...request.headers].filter(([name, value]): boolean => {
        size += name.length + value.length;
        return size <= MAX_HEADER_BYTES;
    }) as Pair[];
}

export async function catchRequest(request: Request, id: string, from: string) {
    const [inbox] = await db().select().from(hookInboxes).where(live(id));
    if (!inbox) return answer(404, 'This webhook inbox does not exist or has expired.\n');
    if (!(await sharedLimit(`hook:${id}`, HOOK_LIMITS.perMinute, 60_000)).success)
        return answer(429, 'Too many requests to this inbox. Slow down.\n');
    const { bytes, size } = await readBody(request);
    const url = new URL(request.url);
    const caught: CaughtRequest = {
        id: randomUUID(),
        at: new Date().toISOString(),
        method: request.method,
        path: `${url.pathname}${url.search}`.slice(0, 4000),
        from,
        headers: headersOf(request),
        body: new TextDecoder().decode(bytes).replaceAll('\0', '\uFFFD'),
        size,
        truncated: size > HOOK_LIMITS.bodyBytes,
    };
    if ((await db().$count(hookRequests)) >= MAX_REQUESTS)
        return answer(503, 'The webhook inbox is full. Try again later.\n');
    await db().insert(hookRequests).values({ id: caught.id, inbox: id, request: caught });
    const old = await newestIn(id).offset(HOOK_LIMITS.requests);
    if (old.length)
        await db()
            .delete(hookRequests)
            .where(
                inArray(
                    hookRequests.id,
                    old.map((row) => row.id),
                ),
            );
    return answer(200, 'OK\n');
}
