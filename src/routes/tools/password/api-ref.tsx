import { createFileRoute, redirect } from '@tanstack/react-router';

/** The old "API reference" page (leak check only): the Password API tab replaces it. */
export const Route = createFileRoute('/tools/password/api-ref')({
    beforeLoad: () => {
        throw redirect({
            to: '/tools/$tool/$task',
            params: { tool: 'password', task: 'api' },
            replace: true,
            statusCode: 301,
        });
    },
});
