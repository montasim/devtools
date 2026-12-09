import { createFileRoute } from '@tanstack/react-router';

import { GamesPage } from '@/features/games/games-page';

/** /games — small browser games, one card each. */
export const Route = createFileRoute('/games/')({
    head: () => ({
        meta: [
            { title: 'Games · DevTools' },
            { name: 'description', content: 'Small games for a break, played in your browser.' },
        ],
    }),
    component: GamesPage,
});
