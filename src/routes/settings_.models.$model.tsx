import { createFileRoute, notFound } from '@tanstack/react-router';

import type { StatsModel } from '@/features/ai/model-stats';
import { MODEL_IDS } from '@/features/ai/models';
import {
    ModelStatsPage,
    ModelStatsSkeleton,
    statsModelName,
} from '@/features/settings/model-stats-page';

const isModel = (id: string): id is StatsModel =>
    id === 'search' || (MODEL_IDS as string[]).includes(id);

/** /settings/models/<model> — one on-device model's use on this device (stats stay local). */
export const Route = createFileRoute('/settings_/models/$model')({
    ssr: false,
    beforeLoad: ({ params }) => {
        if (!isModel(params.model)) throw notFound();
    },
    head: ({ params }) => ({
        meta: [
            {
                title: `${isModel(params.model) ? statsModelName(params.model) : 'Model'} stats · DevTools`,
            },
            { name: 'robots', content: 'noindex' },
        ],
    }),
    pendingComponent: function Pending() {
        return <ModelStatsSkeleton model={Route.useParams().model as StatsModel} />;
    },
    component: function Stats() {
        const { model } = Route.useParams();
        return <ModelStatsPage model={model as StatsModel} />;
    },
});
