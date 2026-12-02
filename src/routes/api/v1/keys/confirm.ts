import { createFileRoute } from '@tanstack/react-router';

import { confirmApiKey } from '@/server/api-keys.server';
import { clientAddress, preflight, readBody, reply, replyError } from '@/server/api-v1.server';
import { rateLimit } from '@/server/rate-limit';

/** POST { token } (from the email link) → { key, name, prefix }, once. */
export const Route = createFileRoute('/api/v1/keys/confirm')({
    server: {
        handlers: {
            OPTIONS: () => preflight(),
            POST: async ({ request }) => {
                if (
                    !rateLimit(`v1-confirm:${clientAddress(request)}`, {
                        limit: 20,
                        windowMs: 60 * 60_000,
                    }).success
                )
                    return replyError(429, 'rate_limited', 'Too many tries. Try again in an hour.');
                const read = await readBody(request);
                if ('response' in read) return read.response;
                const token = (read.body as { token?: unknown } | null)?.token;
                if (typeof token !== 'string' || !/^[\w-]{20,64}$/.test(token))
                    return replyError(400, 'bad_request', 'Send the token from the email link');
                try {
                    const made = await confirmApiKey(token);
                    if (!made)
                        return replyError(
                            410,
                            'link_used',
                            'This link was already used or has expired. Ask for a new key.',
                        );
                    return reply(made);
                } catch {
                    return replyError(
                        503,
                        'unavailable',
                        'The key could not be made right now. Try the link again shortly.',
                    );
                }
            },
        },
    },
});
