import { createFileRoute } from '@tanstack/react-router';

import McpPage from '@/components/app-pages/mcp-page';
import { pageHead } from '@/lib/page-head';

type McpSearch = { view?: 'tools'; group?: string };

export const Route = createFileRoute('/mcp')({
    head: () =>
        pageHead(
            'MCP server',
            '/mcp',
            'Let Claude, Cursor or VS Code call DevTools tools with your API key.',
        ),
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
