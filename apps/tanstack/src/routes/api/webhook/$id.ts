import { createFileRoute } from '@tanstack/react-router';

import { capture, INBOX_ID } from '@/features/network/webhook-store.server';

import { rateLimit } from '../../../../../../lib/rate-limit';

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Max-Age': '86400',
};

/** Any request to /api/webhook/<id> lands in that inbox (the Webhook inbox page shows them). */
async function receive({ request, params }: { request: Request; params: { id: string } }) {
    if (!INBOX_ID.test(params.id))
        return Response.json({ ok: false, error: 'Unknown inbox' }, { status: 404, headers: CORS });
    const sender = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    if (!rateLimit(`${sender}:webhook`, { limit: 120, windowMs: 60_000 }).success)
        return Response.json(
            { ok: false, error: 'Rate limit exceeded' },
            { status: 429, headers: CORS },
        );
    await capture(params.id, request);
    return Response.json({ ok: true }, { headers: { ...CORS, 'Cache-Control': 'no-store' } });
}

export const Route = createFileRoute('/api/webhook/$id')({
    server: {
        handlers: {
            GET: receive,
            POST: receive,
            PUT: receive,
            PATCH: receive,
            DELETE: receive,
            HEAD: receive,
            OPTIONS: () => new Response(null, { status: 204, headers: CORS }),
        },
    },
});
