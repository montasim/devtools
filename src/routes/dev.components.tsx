import { createFileRoute, notFound } from '@tanstack/react-router';

import { ComponentsPage } from '@/features/dev/components-page';

/** Every basic component next to its spec class, for the spec check. Development only. */
export const Route = createFileRoute('/dev/components')({
    beforeLoad: () => {
        if (!import.meta.env.DEV) throw notFound();
    },
    component: ComponentsPage,
});
