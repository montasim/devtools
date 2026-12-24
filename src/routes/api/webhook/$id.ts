import { createFileRoute } from '@tanstack/react-router';

import { callerOf } from '@/server/caller.server';
import { catchRequest } from '@/server/webhooks.server';

const receive = ({ request, params }: { request: Request; params: { id: string } }) =>
    catchRequest(request, params.id, callerOf(request));

export const Route = createFileRoute('/api/webhook/$id')({
    server: {
        handlers: {
            GET: receive,
            POST: receive,
            PUT: receive,
            PATCH: receive,
            DELETE: receive,
            HEAD: receive,
            OPTIONS: receive,
        },
    },
});
