import { createFileRoute } from '@tanstack/react-router';

import { KNOWN_MODELS } from '@/components/app-pages/known-models';
import ModelStatsPage from '@/components/app-pages/mstats-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/settings/usage')({
    head: () => pageHead('AI model use'),
    validateSearch: (search: Record<string, unknown>): { model: string } => ({
        model:
            typeof search.model === 'string' && search.model
                ? search.model
                : (KNOWN_MODELS[0]?.id ?? ''),
    }),
    component: ModelStatsRoute,
});

function ModelStatsRoute() {
    const { model } = Route.useSearch();
    return <ModelStatsPage key={model} model={model} />;
}
