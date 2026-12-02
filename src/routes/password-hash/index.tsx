import { createFileRoute, redirect } from '@tanstack/react-router';

/** The old /password-hash address: Hash now lives at /password/hash. */
export const Route = createFileRoute('/password-hash/')({
    beforeLoad: () => {
        throw redirect({
            to: '/tools/$tool/$task',
            params: { tool: 'password', task: 'hash' },
            replace: true,
            statusCode: 301,
        });
    },
});
