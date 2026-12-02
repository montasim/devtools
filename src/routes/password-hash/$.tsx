import { createFileRoute, redirect } from '@tanstack/react-router';

/**
 * Hash and Verify used to be their own tool at /password-hash/…; they are part of Password now
 * (/password/hash, /password/verify). Old links and bookmarks forward there.
 */
export const Route = createFileRoute('/password-hash/$')({
    beforeLoad: ({ params }) => {
        const task = params._splat === 'verify' ? 'verify' : 'hash';
        throw redirect({
            to: '/tools/$tool/$task',
            params: { tool: 'password', task },
            replace: true,
            statusCode: 301,
        });
    },
});
