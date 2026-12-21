import { createFileRoute } from '@tanstack/react-router';

import BrowsePage, { RECENT_ID } from '@/components/app-pages/browse-page';

export const Route = createFileRoute('/recent')({ component: RecentRoute });

function RecentRoute() {
    return <BrowsePage key={RECENT_ID} state="ready" groupId={RECENT_ID} />;
}
