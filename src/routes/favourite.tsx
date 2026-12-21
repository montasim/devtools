import { createFileRoute } from '@tanstack/react-router';

import BrowsePage, { FAVOURITES_ID } from '@/components/app-pages/browse-page';

export const Route = createFileRoute('/favourite')({ component: FavouriteRoute });

function FavouriteRoute() {
    return <BrowsePage key={FAVOURITES_ID} state="ready" groupId={FAVOURITES_ID} />;
}
