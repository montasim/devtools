import { createFileRoute } from '@tanstack/react-router';

import { authorize, preflight, readBody, reply, replyError } from '@/server/api.server';
import { runApi } from '@/tools/api-run';
import { apiTool } from '@/tools/index';

export const Route = createFileRoute('/api/v1/tools/$tool/$slug')({
    server: {
        handlers: {
            OPTIONS: () => preflight(),
            POST: async ({ request, params }) => {
                const tool = apiTool(params.tool, params.slug);
                if (!tool)
                    return replyError(
                        404,
                        'not_found',
                        `No endpoint /api/v1/tools/${params.tool}/${params.slug}.`,
                    );
                const auth = await authorize(request);
                if ('response' in auth) return auth.response;
                const read = await readBody(request);
                if ('response' in read) return read.response;
                const answer = await runApi(tool, read.body);
                return reply(answer.body, answer.status, auth.headers);
            },
        },
    },
});
