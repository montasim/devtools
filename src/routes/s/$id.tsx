import { createFileRoute } from '@tanstack/react-router';

import SharedPage from '@/components/app-pages/shared-page';
import { getShare, type SharedView } from '@/server/share.functions';

const missing: SharedView = { status: 'not-found' };

export const Route = createFileRoute('/s/$id')({
    loader: ({ params }) => getShare({ data: params.id }).catch(() => missing),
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
