import { createFileRoute } from '@tanstack/react-router';

import ModelStatsPage from '@/components/app-pages/mstats-page';

export const Route = createFileRoute('/settings/usage')({
    component: () => <ModelStatsPage state="ready" />,
});
