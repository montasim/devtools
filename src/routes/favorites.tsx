import { createFileRoute } from '@tanstack/react-router';

import BrowsePage, { FAVOURITES_ID } from '@/components/app-pages/browse-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/favorites')({
    head: () => pageHead('Favorites'),
    component: FavoritesRoute,
});

function FavoritesRoute() {
    return <BrowsePage key={FAVOURITES_ID} state="ready" groupId={FAVOURITES_ID} />;
}
