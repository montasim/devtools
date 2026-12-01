import { createFileRoute } from '@tanstack/react-router';

import { findSpam, spamRisk } from '@/features/utilities/spam';

import { rateLimit } from '../../../../../../lib/rate-limit';

/** POST { text } → { spam, risk, words }. Nothing is stored. */
export const Route = createFileRoute('/api/spam-words/check')({
    server: {
        handlers: {
            POST: async ({ request }) => {
                const reply = (body: object, status = 200) =>
                    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
                const address = request.headers.get('x-forwarded-for') ?? 'unknown';
                if (!rateLimit(`${address}:spam-words`, { limit: 100, windowMs: 60_000 }).success)
                    return reply({ error: 'Rate limit exceeded' }, 429);
                try {
                    const body = (await request.json()) as { text?: unknown };
                    if (typeof body.text !== 'string' || !body.text.trim())
                        return reply({ error: 'Send the text to check' }, 400);
                    if (body.text.length > 100_000)
                        return reply({ error: 'Text is longer than 100,000 characters' }, 413);
                    const hits = findSpam(body.text);
                    const counts = new Map<
                        string,
                        { word: string; category: string; count: number }
                    >();
                    for (const h of hits) {
                        const seen = counts.get(h.word);
                        if (seen) seen.count++;
                        else counts.set(h.word, { word: h.word, category: h.category, count: 1 });
                    }
                    return reply({
                        spam: hits.length > 0,
                        risk: spamRisk(hits, body.text),
                        words: [...counts.values()].sort((a, b) => b.count - a.count),
                    });
                } catch {
                    return reply({ error: 'Invalid request' }, 400);
                }
            },
        },
    },
});
