import { createFileRoute } from '@tanstack/react-router';

import { runEndpoint } from '@/features/api/endpoint';
import { apiEndpoint } from '@/features/api/endpoints';

import { authorize, CORS, preflight, readBody, replyError, reply } from '@/server/api-v1.server';

/**
 * POST /api/v1/tools/<tool>/<slug>: every task of a tool page as an endpoint (see features/api/endpoints.ts).
 * JSON reply { task, result } by default; ?raw=1 sends the output itself (Compare: ?raw=diff|patch|markdown).
 */
export const Route = createFileRoute('/api/v1/tools/$tool/$slug')({
    server: {
        handlers: {
            OPTIONS: () => preflight(),
            POST: async ({ request, params }) => {
                const endpoint = apiEndpoint(params.tool, params.slug);
                if (!endpoint)
                    return replyError(
                        404,
                        'not_found',
                        `No endpoint /api/v1/tools/${params.tool}/${params.slug}. See /api/v1/openapi.json for the list.`,
                    );
                const auth = await authorize(request);
                if ('response' in auth) return auth.response;
                const read = await readBody(request);
                if ('response' in read) return read.response;

                await endpoint.ready?.();
                const out = await runEndpoint(endpoint, read.body);
                if (!out.ok) {
                    // Validate: unreadable input is the answer, not a failed call
                    if (out.result)
                        return reply(
                            { task: endpoint.slug, result: out.result },
                            200,
                            auth.headers,
                        );
                    const { status, code, message, ...where } = out.error;
                    return replyError(status, code, message, where, auth.headers);
                }

                const raw = new URL(request.url).searchParams.get('raw');
                if (raw && raw !== '0' && raw !== 'false') {
                    const named = endpoint.raws?.[raw];
                    if (named)
                        return new Response(named.build(out.ran), {
                            headers: {
                                'Content-Type': `${named.mime}; charset=utf-8`,
                                'Cache-Control': 'no-store',
                                ...CORS,
                                ...auth.headers,
                            },
                        });
                    if (raw !== '1' && raw !== 'true')
                        return replyError(
                            400,
                            'bad_raw',
                            `raw can be 1${Object.keys(endpoint.raws ?? {})
                                .map((k) => `, ${k}`)
                                .join('')}`,
                            {},
                            auth.headers,
                        );
                    const own = endpoint.raw?.(out.ran);
                    if (own)
                        return new Response(own.body, {
                            headers: {
                                'Content-Type': own.mime,
                                'Cache-Control': 'no-store',
                                ...CORS,
                                ...auth.headers,
                            },
                        });
                    const { copy, mime } = out.ran.result;
                    if (copy == null)
                        return replyError(
                            400,
                            'no_raw',
                            'This endpoint has no raw output; leave out raw.',
                            {},
                            auth.headers,
                        );
                    return new Response(copy, {
                        headers: {
                            'Content-Type': `${mime}; charset=utf-8`,
                            'Cache-Control': 'no-store',
                            ...CORS,
                            ...auth.headers,
                        },
                    });
                }
                return reply({ task: endpoint.slug, result: out.result }, 200, auth.headers);
            },
        },
    },
});
