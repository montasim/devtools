import { createFileRoute } from '@tanstack/react-router';

import {
    authorize,
    CORS,
    KEY_RATE_LIMIT,
    readBody,
    reply,
    replyError,
} from '@/server/api-v1.server';
import { mcpReply } from '@/server/mcp.server';
import { rateLimit } from '@/server/rate-limit';

const MAX_BATCH = 50;

const MCP_CORS = {
    ...CORS,
    'Access-Control-Allow-Headers': `${CORS['Access-Control-Allow-Headers']}, Mcp-Session-Id, Mcp-Protocol-Version`,
};

/** No event stream: every reply comes back on its POST. */
const noStream = () =>
    new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', ...MCP_CORS } });

/**
 * /api/mcp: the MCP server (Streamable HTTP). Needs the same API key as /api/v1, and counts
 * against its rate limit.
 */
export const Route = createFileRoute('/api/mcp')({
    server: {
        handlers: {
            OPTIONS: () => new Response(null, { status: 204, headers: MCP_CORS }),
            GET: noStream,
            DELETE: noStream,
            POST: async ({ request }) => {
                const auth = await authorize(request);
                if ('response' in auth) return auth.response;
                const read = await readBody(request);
                if ('response' in read) return read.response;
                // A batch counts each of its calls against the key's limit, not just the one request
                if (Array.isArray(read.body)) {
                    if (read.body.length > MAX_BATCH)
                        return replyError(
                            400,
                            'batch_too_large',
                            `Send at most ${MAX_BATCH} messages in one batch.`,
                            {},
                            auth.headers,
                        );
                    for (let i = 1; i < read.body.length; i++)
                        if (
                            !rateLimit(`v1:${auth.owner.id}`, {
                                limit: KEY_RATE_LIMIT,
                                windowMs: 60_000,
                            }).success
                        )
                            return replyError(
                                429,
                                'rate_limited',
                                `More than ${KEY_RATE_LIMIT} calls a minute with this key. Wait for the reset.`,
                            );
                }
                const out = await mcpReply(read.body);
                if (!out) return new Response(null, { status: 202, headers: MCP_CORS });
                return reply(out, 200, { ...auth.headers, ...MCP_CORS });
            },
        },
    },
});
