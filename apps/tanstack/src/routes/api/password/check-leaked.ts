import { createFileRoute } from '@tanstack/react-router';

import { rateLimit } from '../../../../../../lib/rate-limit';

export const Route = createFileRoute('/api/password/check-leaked')({
    server: {
        handlers: {
            POST: async ({ request }) => {
                const reply = (body: object, status = 200) =>
                    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
                const address = request.headers.get('x-forwarded-for') ?? 'unknown';
                if (
                    !rateLimit(`${address}:password-check`, { limit: 100, windowMs: 60_000 })
                        .success
                )
                    return reply({ error: 'Rate limit exceeded' }, 429);
                try {
                    const body: unknown = await request.json();
                    if (
                        !body ||
                        typeof body !== 'object' ||
                        !('password' in body) ||
                        typeof body.password !== 'string'
                    )
                        return reply({ leaked: false }, 400);
                    const { getCommonPasswordsSet } =
                        await import('@legacy/password/utils/password-data');
                    return reply({ leaked: getCommonPasswordsSet().has(body.password) });
                } catch {
                    return reply({ error: 'Invalid request' }, 400);
                }
            },
        },
    },
});
