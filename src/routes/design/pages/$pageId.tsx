import { createFileRoute } from '@tanstack/react-router';

import { PagePreview } from '@/components/design/page-preview';

export const Route = createFileRoute('/design/pages/$pageId')({
    validateSearch: (search: Record<string, unknown>): { state: string } => ({
        state: typeof search.state === 'string' ? search.state : 'ready',
    }),
    component: PageRoute,
});

function PageRoute() {
    const { pageId } = Route.useParams();
    const { state } = Route.useSearch();
    return <PagePreview pageId={pageId} state={state} />;
}
