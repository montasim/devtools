import { createFileRoute } from '@tanstack/react-router';

import McpPage from '@/components/app-pages/mcp-page';

type McpSearch = { view?: 'tools'; group?: string };

export const Route = createFileRoute('/mcp')({
    validateSearch: (search: Record<string, unknown>): McpSearch =>
        search.view === 'tools'
            ? {
                  view: 'tools',
                  ...(typeof search.group === 'string' ? { group: search.group } : {}),
              }
            : {},
    component: McpRoute,
});

function McpRoute() {
    const { view, group } = Route.useSearch();
    return (
        <McpPage key={`${view ?? 'setup'}-${group ?? ''}`} state={view ?? 'ready'} group={group} />
    );
}
