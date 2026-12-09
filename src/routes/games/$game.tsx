import { createFileRoute, notFound } from '@tanstack/react-router';

import { GamePage } from '@/features/games/games-page';
import { gameById } from '@/features/games/games';

/** /games/<id> — one game, playing in the page. */
export const Route = createFileRoute('/games/$game')({
    loader: ({ params }) => {
        const game = gameById(params.game);
        if (!game) throw notFound();
        return game;
    },
    head: ({ loaderData }) =>
        loaderData
            ? {
                  meta: [
                      { title: `${loaderData.name} · Games · DevTools` },
                      { name: 'description', content: loaderData.blurb },
                  ],
              }
            : {},
    component: GameRoute,
});

function GameRoute() {
    const game = Route.useLoaderData();
    return <GamePage key={game.id} game={game} />;
}
