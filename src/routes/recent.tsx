import { createFileRoute } from '@tanstack/react-router';

import BrowsePage, { RECENT_ID } from '@/components/app-pages/browse-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/recent')({
    head: () => pageHead('Recent tools'),
    component: RecentRoute,
});

function RecentRoute() {
    return <BrowsePage key={RECENT_ID} state="ready" groupId={RECENT_ID} />;
}
