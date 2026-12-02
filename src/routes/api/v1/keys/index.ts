import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { requestApiKey } from '@/server/api-keys.server';
import { clientAddress, preflight, readBody, reply, replyError } from '@/server/api-v1.server';
import { rateLimit } from '@/server/rate-limit';

const ask = z.object({
    name: z.string().trim().min(1, 'Name the key').max(60, 'Keep the name under 60 characters'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
});

/** POST { name, email } → emails a one-time link that makes the key. No key is needed. */
export const Route = createFileRoute('/api/v1/keys/')({
    server: {
        handlers: {
            OPTIONS: () => preflight(),
            POST: async ({ request }) => {
                const read = await readBody(request);
                if ('response' in read) return read.response;
                const parsed = ask.safeParse(read.body);
                if (!parsed.success)
                    return replyError(400, 'bad_request', parsed.error.issues[0].message);
                const { name, email } = parsed.data;
                const hour = 60 * 60_000;
                if (
                    !rateLimit(`v1-keys:${clientAddress(request)}`, { limit: 5, windowMs: hour })
                        .success ||
                    !rateLimit(`v1-keys:${email}`, { limit: 3, windowMs: hour }).success
                )
                    return replyError(
                        429,
                        'rate_limited',
                        'Too many key requests. Try again in an hour.',
                    );
                try {
                    await requestApiKey(name, email);
                } catch {
                    return replyError(
                        503,
                        'unavailable',
                        'The request could not be sent right now. Try again shortly.',
                    );
                }
                return reply(
                    {
                        status: 'sent',
                        message: `Check ${email} for a link to confirm the key. It works once, for 30 minutes.`,
                    },
                    202,
                );
            },
        },
    },
});
