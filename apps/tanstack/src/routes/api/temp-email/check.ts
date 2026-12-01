import { createFileRoute } from '@tanstack/react-router';

import { checkEntry, loadList } from '@/features/utilities/email-lists';

import { rateLimit } from '../../../../../../lib/rate-limit';

/** POST { email } or { domain } → { disposable, domain }. Nothing is stored. */
export const Route = createFileRoute('/api/temp-email/check')({
    server: {
        handlers: {
            POST: async ({ request }) => {
                const reply = (body: object, status = 200) =>
                    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
                const address = request.headers.get('x-forwarded-for') ?? 'unknown';
                if (!rateLimit(`${address}:temp-email`, { limit: 100, windowMs: 60_000 }).success)
                    return reply({ error: 'Rate limit exceeded' }, 429);
                try {
                    const body = (await request.json()) as { email?: unknown; domain?: unknown };
                    const input =
                        typeof body.domain === 'string' && body.domain.trim()
                            ? body.domain.trim()
                            : typeof body.email === 'string'
                              ? body.email.trim()
                              : '';
                    if (!input || input.length > 320)
                        return reply({ error: 'Send an email or a domain' }, 400);
                    const result = checkEntry(input, await loadList('temp'));
                    if (result.status === 'invalid')
                        return reply({ error: 'That is not an email address or a domain' }, 400);
                    return reply({ disposable: result.status === 'listed', domain: result.domain });
                } catch {
                    return reply({ error: 'Invalid request' }, 400);
                }
            },
        },
    },
});
