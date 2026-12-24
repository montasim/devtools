import { createFileRoute } from '@tanstack/react-router';

import { authorize, CORS, KEY_RATE_LIMIT, readBody, reply, replyError } from '@/server/api.server';
import { sharedLimit } from '@/server/shared-limit.server';
import { mcpReply } from '@/tools/mcp';

const MAX_BATCH = 50;

const HEADERS = {
    ...CORS,
    'Access-Control-Allow-Headers': `${CORS['Access-Control-Allow-Headers']}, Mcp-Session-Id, Mcp-Protocol-Version`,
};

const noStream = () =>
    new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', ...HEADERS } });

export const Route = createFileRoute('/api/mcp')({
    server: {
        handlers: {
            OPTIONS: () => new Response(null, { status: 204, headers: HEADERS }),
            GET: noStream,
            DELETE: noStream,
            POST: async ({ request }) => {
                const auth = await authorize(request);
                if ('response' in auth) return auth.response;
                const read = await readBody(request);
                if ('response' in read) return read.response;
                if (Array.isArray(read.body)) {
                    if (read.body.length > MAX_BATCH)
                        return replyError(
                            400,
                            'batch_too_large',
                            `Send at most ${MAX_BATCH} messages in one batch.`,
                        );
                    for (let extra = 1; extra < read.body.length; extra += 1)
                        if (
                            !(await sharedLimit(`v1:${auth.owner.id}`, KEY_RATE_LIMIT, 60_000))
                                .success
                        )
                            return replyError(
                                429,
                                'rate_limited',
                                `More than ${KEY_RATE_LIMIT} calls a minute with this key. Wait for the reset.`,
                                auth.headers,
                            );
                }
                const answer = await mcpReply(read.body);
                return answer
                    ? reply(answer, 200, { ...auth.headers, ...HEADERS })
                    : new Response(null, { status: 202, headers: HEADERS });
            },
        },
    },
});
