import { createFileRoute, redirect } from '@tanstack/react-router';

/** Warranty and accuracy information now lives in the Terms. */
export const Route = createFileRoute('/disclaimer')({
    beforeLoad: () => {
        throw redirect({ to: '/terms', hash: 'disclaimer', replace: true, statusCode: 301 });
    },
});
