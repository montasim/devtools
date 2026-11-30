import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/json/')({
    beforeLoad: () => {
        throw redirect({ to: '/json/$task', params: { task: 'format' } });
    },
});
