import { createFileRoute, redirect } from '@tanstack/react-router';

/** /tools on its own: the list of every tool, on Home. */
export const Route = createFileRoute('/tools/')({
    beforeLoad: () => {
        throw redirect({ to: '/', hash: 'tools', replace: true });
    },
});
