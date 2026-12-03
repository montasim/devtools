import { createFileRoute } from '@tanstack/react-router';

import { openApiDocument } from '@/features/api/openapi';

import { CORS, preflight } from '@/server/api-v1.server';

/** GET /api/v1/openapi.json — the API described for Postman, Swagger and code generators. Public. */
export const Route = createFileRoute('/api/v1/openapi.json')({
    server: {
        handlers: {
            OPTIONS: () => preflight(),
            GET: ({ request }) =>
                Response.json(openApiDocument(new URL(request.url).origin), {
                    headers: { 'Cache-Control': 'public, max-age=300', ...CORS },
                }),
        },
    },
});
