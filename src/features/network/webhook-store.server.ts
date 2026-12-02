/*
 * Webhook inbox: requests sent to /api/webhook/<id>, kept in this server's memory (like the old
 * tool). Bounded: 500 inboxes, the last 100 requests each, 64 KB of body, gone after 24 hours.
 *
 * shortcut: memory is per server instance and lost on restart; move to the database (a table and
 * a migration) if inboxes must survive deploys or work across several instances.
 */

export interface CapturedRequest {
    id: string;
    method: string;
    path: string;
    query: [string, string][];
    headers: [string, string][];
    body: string;
    size: number;
    truncated: boolean;
    contentType: string;
    /** Who sent it, as the first proxy saw it. */
    from: string;
    at: number;
}

const INBOXES = new Map<string, { requests: CapturedRequest[]; touched: number }>();
const MAX_INBOXES = 500;
const MAX_REQUESTS = 100;
const MAX_BODY = 64_000;
const TTL = 24 * 60 * 60_000;

export const INBOX_ID = /^[a-z0-9]{16}$/;

function prune(now: number) {
    for (const [id, box] of INBOXES) if (now - box.touched > TTL) INBOXES.delete(id);
    while (INBOXES.size > MAX_INBOXES) INBOXES.delete(INBOXES.keys().next().value!);
}

/** Keep one request (newest first). */
export async function capture(id: string, request: Request): Promise<void> {
    const now = Date.now();
    prune(now);
    const url = new URL(request.url);
    const text = request.method === 'GET' || request.method === 'HEAD' ? '' : await request.text();
    const headers = [...request.headers.entries()].filter(
        ([k]) => !/^(x-forwarded-|x-vercel-|x-real-ip|cf-|cookie)/i.test(k) && k !== 'host',
    );
    const entry: CapturedRequest = {
        id: crypto.randomUUID(),
        method: request.method,
        path: url.pathname,
        query: [...url.searchParams.entries()],
        headers,
        body: text.slice(0, MAX_BODY),
        size: new TextEncoder().encode(text).length,
        truncated: text.length > MAX_BODY,
        contentType: request.headers.get('content-type') ?? '',
        from: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '',
        at: now,
    };
    const box = INBOXES.get(id) ?? { requests: [], touched: now };
    box.requests.unshift(entry);
    box.requests.length = Math.min(box.requests.length, MAX_REQUESTS);
    box.touched = now;
    INBOXES.delete(id);
    INBOXES.set(id, box);
}

export function inbox(id: string): CapturedRequest[] {
    const box = INBOXES.get(id);
    if (box) box.touched = Date.now();
    return box?.requests ?? [];
}

export function clearInbox(id: string) {
    INBOXES.delete(id);
}
