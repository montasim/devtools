import { createFileRoute, redirect } from '@tanstack/react-router';

import SharedPage from '@/components/app-pages/shared-page';
import { pageHead } from '@/lib/page-head';
import { getShare, type SharedView } from '@/server/share.functions';

const missing: SharedView = { status: 'not-found' };

export const Route = createFileRoute('/s/$id')({
    head: () => pageHead('Shared with you'),
    loader: async ({ params }) => {
        const link = await getShare({ data: params.id }).catch(() => missing);
        if (link.status === 'away') throw redirect({ href: link.url, statusCode: 302 });
        return link;
    },
    component: SharedRoute,
});

function SharedRoute() {
    const link = Route.useLoaderData();
    return (
        <SharedPage
            key={link.status === 'open' ? link.code : link.status}
            state="ready"
            link={link}
        />
    );
}
