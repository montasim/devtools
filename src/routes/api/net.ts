import { createFileRoute } from '@tanstack/react-router';

import { callerOf, sameSite } from '@/server/caller.server';
import { jobSchema, runNet } from '@/server/net.server';
import { ToolError } from '@/tools/define';

const answer = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const refuse = (status: number, title: string, detail: string) =>
    answer({ error: { title, detail } }, status);

const MAX_JOB = 1_500_000;

export const Route = createFileRoute('/api/net')({
    server: {
        handlers: {
            POST: async ({ request }) => {
                if (!sameSite(request))
                    return refuse(
                        403,
                        'Not allowed',
                        'This address only serves the DevTools pages.',
                    );
                const text = await request.text();
                if (text.length > MAX_JOB)
                    return refuse(413, 'Too much to send', 'The request body can be up to 1 MB.');
                let given: unknown;
                try {
                    given = JSON.parse(text);
                } catch {
                    return refuse(400, 'Can’t read the request', 'It isn’t JSON.');
                }
                const job = jobSchema.safeParse(given);
                if (!job.success)
                    return refuse(
                        400,
                        'Can’t send this',
                        `${job.error.issues[0]?.path.join('.') ?? ''}: ${job.error.issues[0]?.message ?? 'not valid'}`,
                    );
                try {
                    const result = await runNet(job.data, {
                        who: callerOf(request),
                        origin: new URL(request.url).origin,
                        signal: request.signal,
                    });
                    return answer({ result });
                } catch (error) {
                    return error instanceof ToolError
                        ? refuse(422, error.message, error.detail)
                        : refuse(500, 'DevTools couldn’t run this', 'Try again in a moment.');
                }
            },
        },
    },
});
