import { createFileRoute } from '@tanstack/react-router';

import { McpPage } from '@/features/api/components/mcp-page';

/** /mcp — connect an AI assistant to every tool through the MCP server. */
export const Route = createFileRoute('/mcp')({
    head: () => ({
        meta: [
            { title: 'MCP server · DevTools' },
            {
                name: 'description',
                content: 'Use every DevTools tool from Claude, Cursor or VS Code over MCP.',
            },
        ],
    }),
    component: McpPage,
});
