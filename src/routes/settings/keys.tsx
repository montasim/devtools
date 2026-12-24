import { createFileRoute } from '@tanstack/react-router';

import KeysPage from '@/components/app-pages/keys-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/settings/keys')({
    head: () =>
        pageHead(
            'API keys',
            '/settings/keys',
            'Get a free key for the DevTools REST API and MCP server.',
        ),
    component: () => <KeysPage state="empty" />,
});
