import { createFileRoute, redirect } from '@tanstack/react-router';

/** Bookmarks to the retired catalogue open the homepage categories. */
export const Route = createFileRoute('/tools/')({
    beforeLoad: () => {
        throw redirect({ to: '/', hash: 'tools', replace: true, statusCode: 301 });
    },
});
