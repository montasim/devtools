import { createFileRoute, notFound } from '@tanstack/react-router';

import GamePage from '@/components/app-pages/game-page';
import { findGame } from '@/lib/games';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/games/$gameId')({
    beforeLoad: ({ params }) => {
        if (!findGame(params.gameId)) throw notFound();
    },
    head: ({ params }) =>
        pageHead(findGame(params.gameId)?.name ?? 'Not found', `/games/${params.gameId}`),
    component: GameRoute,
});

function GameRoute() {
    const { gameId } = Route.useParams();
    return <GamePage key={gameId} state="ready" gameId={gameId} live />;
}
