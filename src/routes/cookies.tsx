import { createFileRoute, redirect } from '@tanstack/react-router';

/** Browser storage is explained in Privacy. Keep old cookie-policy links working. */
export const Route = createFileRoute('/cookies')({
    beforeLoad: () => {
        throw redirect({
            to: '/privacy',
            hash: 'information-we-collect',
            replace: true,
            statusCode: 301,
        });
    },
});
