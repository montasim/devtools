import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import BrowsePage from '@/components/app-pages/browse-page';
import { AI_ID, GROUPS } from '@/lib/catalog';
import { pageHead } from '@/lib/page-head';

const groupOf = (id: string) => GROUPS.find((group) => group.id === id);

export const Route = createFileRoute('/browse/$groupId')({
    beforeLoad: ({ params }) => {
        if (params.groupId === AI_ID) throw redirect({ to: '/on-device-ai', statusCode: 301 });
        if (!groupOf(params.groupId)) throw notFound();
    },
    head: ({ params }) =>
        pageHead(`${groupOf(params.groupId)?.label ?? 'All'} tools`, `/browse/${params.groupId}`),
    component: BrowseRoute,
});

function BrowseRoute() {
    const { groupId } = Route.useParams();
    return <BrowsePage key={groupId} state="ready" groupId={groupId} />;
}
