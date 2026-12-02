import { createFileRoute, redirect } from '@tanstack/react-router';

/** Shared links used to be /s/<code>; they are /<code> now. Old links keep working. */
export const Route = createFileRoute('/s/$code')({
    beforeLoad: ({ params }) => {
        throw redirect({ to: '/$code', params, replace: true, statusCode: 301 });
    },
});
