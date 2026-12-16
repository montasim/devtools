import { createFileRoute } from '@tanstack/react-router';

import BrowsePage from '@/components/app-pages/browse-page';

export const Route = createFileRoute('/browse/$groupId')({ component: BrowseRoute });

function BrowseRoute() {
    const { groupId } = Route.useParams();
    return <BrowsePage key={groupId} state="ready" groupId={groupId} />;
}
