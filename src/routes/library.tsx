import { createFileRoute } from '@tanstack/react-router';

import LibraryPage from '@/components/app-pages/library-page';
import { pageHead } from '@/lib/page-head';

const VIEWS = ['saved', 'recent', 'shared', 'short'] as const;

type LibrarySearch = { view?: (typeof VIEWS)[number] };

export const Route = createFileRoute('/library')({
    head: () => pageHead('Library'),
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
