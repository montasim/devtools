import { createFileRoute } from '@tanstack/react-router';

import { keyFrom, revokeApiKey } from '@/server/api-keys.server';
import { clientAddress, preflight, reply, replyError } from '@/server/api-v1.server';
import { rateLimit } from '@/server/rate-limit';

/** DELETE with the key in Authorization (or X-API-Key) → revokes that key. */
export const Route = createFileRoute('/api/v1/keys/current')({
    server: {
        handlers: {
            OPTIONS: () => preflight(),
            DELETE: async ({ request }) => {
                if (
                    !rateLimit(`v1-revoke:${clientAddress(request)}`, {
                        limit: 20,
                        windowMs: 60 * 60_000,
                    }).success
                )
                    return replyError(429, 'rate_limited', 'Too many tries. Try again in an hour.');
                const key = keyFrom(request);
                if (!key)
                    return replyError(
                        401,
                        'missing_key',
                        'Send the key to revoke as "Authorization: Bearer dtk_…".',
                    );
                try {
                    if (!(await revokeApiKey(key)))
                        return replyError(
                            404,
                            'not_found',
                            'This key is unknown or already revoked.',
                        );
                    return reply({ revoked: true });
                } catch {
                    return replyError(
                        503,
                        'unavailable',
                        'The key could not be revoked right now. Try again shortly.',
                    );
                }
            },
        },
    },
});
