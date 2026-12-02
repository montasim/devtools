import { createFileRoute } from '@tanstack/react-router';

import { ToolsPage } from '@/features/catalog/components/tools-page';
import { CATALOG, TOOL_COUNT } from '@/features/catalog/tools';

/** /tools: every tool, by category, with search over tools and their tasks. */
export const Route = createFileRoute('/tools/')({
    head: () => ({
        meta: [
            { title: 'All tools · DevTools' },
            {
                name: 'description',
                content: `${TOOL_COUNT} free developer tools in ${CATALOG.length} categories, running in your browser.`,
            },
        ],
    }),
    component: ToolsPage,
});
