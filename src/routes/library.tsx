import { createFileRoute } from '@tanstack/react-router';

import LibraryPage from '@/components/app-pages/library-page';

const VIEWS = ['saved', 'recent', 'shared', 'short'] as const;

type LibrarySearch = { view?: (typeof VIEWS)[number] };

export const Route = createFileRoute('/library')({
    validateSearch: (search: Record<string, unknown>): LibrarySearch => {
        const view = VIEWS.find((one) => one === search.view);
        return view ? { view } : {};
    },
    component: LibraryRoute,
});

function LibraryRoute() {
    const { view } = Route.useSearch();
    return <LibraryPage key={view ?? 'saved'} state="live" initialView={view} />;
}
