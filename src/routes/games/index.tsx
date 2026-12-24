import { createFileRoute } from '@tanstack/react-router';

import GamesPage from '@/components/app-pages/games-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/games/')({
    head: () => pageHead('Games', '/games', 'Small games to play in your browser.'),
    component: () => <GamesPage state="fresh" />,
});
