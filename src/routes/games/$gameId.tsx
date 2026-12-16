import { createFileRoute, useLocation } from '@tanstack/react-router';

import ErrorPage from '@/components/app-pages/error-page';
import GamePage from '@/components/app-pages/game-page';
import { findGame } from '@/lib/games';

export const Route = createFileRoute('/games/$gameId')({ component: GameRoute });

function GameRoute() {
    const { gameId } = Route.useParams();
    const { pathname } = useLocation();
    return findGame(gameId) ? (
        <GamePage key={gameId} state="ready" gameId={gameId} live />
    ) : (
        <ErrorPage state="ready" path={pathname} />
    );
}
