import { randomBytes, randomUUID } from 'node:crypto';

import { HOOK_LIMITS } from '@/lib/webhook-limits';
import { rateLimit } from '@/server/rate-limit';
import { ToolError } from '@/tools/define';
import type { CaughtRequest, Pair } from '@/tools/dev-net/caller';

type Inbox = { expires: number; requests: CaughtRequest[] };

const MAX_INBOXES = 1000;
const MAX_TOTAL_BYTES = 64_000_000;
const MAX_HEADER_BYTES = 16_000;

const inboxes = new Map<string, Inbox>();

const weight = (request: CaughtRequest) => request.body.length + 2000;

const total = () =>
    [...inboxes.values()].reduce(
        (sum, inbox) => sum + inbox.requests.reduce((all, one) => all + weight(one), 0),
        0,
    );

function sweep(now = Date.now()) {
    for (const [id, inbox] of inboxes) if (inbox.expires <= now) inboxes.delete(id);
}

export function newInbox() {
    sweep();
    if (inboxes.size >= MAX_INBOXES)
        throw new ToolError(
            'Every inbox is in use',
            'The server keeps a limited number of inboxes. Try again in a few minutes.',
        );
    const id = randomBytes(16).toString('hex');
    inboxes.set(id, { expires: Date.now() + HOOK_LIMITS.hours * 3_600_000, requests: [] });
    return id;
}

export function readInbox(id: string) {
    sweep();
    const inbox = inboxes.get(id);
    if (!inbox)
        throw new ToolError(
            'This inbox is gone',
            `Inboxes last ${HOOK_LIMITS.hours} hours and are cleared when the server restarts. Make a new address.`,
        );
    return inbox;
}

export function clearInbox(id: string) {
    readInbox(id).requests = [];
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
    sweep();
    const inbox = inboxes.get(id);
    if (!inbox) return answer(404, 'This webhook inbox does not exist or has expired.\n');
    if (!rateLimit(`hook:${id}`, HOOK_LIMITS.perMinute, 60_000).success)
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
        body: new TextDecoder().decode(bytes),
        size,
        truncated: size > HOOK_LIMITS.bodyBytes,
    };
    if (total() + weight(caught) > MAX_TOTAL_BYTES)
        return answer(503, 'The webhook inbox is full. Try again later.\n');
    inbox.requests = [caught, ...inbox.requests].slice(0, HOOK_LIMITS.requests);
    return answer(200, 'OK\n');
}
