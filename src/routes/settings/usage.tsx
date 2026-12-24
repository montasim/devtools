import { createFileRoute } from '@tanstack/react-router';

import ModelStatsPage from '@/components/app-pages/mstats-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/settings/usage')({
    head: () => pageHead('AI model use'),
    component: () => <ModelStatsPage state="empty" />,
});
