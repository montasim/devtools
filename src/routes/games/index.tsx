import { createFileRoute } from '@tanstack/react-router';

import GamesPage from '@/components/app-pages/games-page';

export const Route = createFileRoute('/games/')({ component: () => <GamesPage state="ready" /> });
