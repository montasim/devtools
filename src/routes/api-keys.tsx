import { createFileRoute } from '@tanstack/react-router';

import { ApiKeysPage } from '@/features/api/components/api-keys-page';

/** /api-keys — ask for a REST API key (confirmed by email), see it once, revoke one. */
export const Route = createFileRoute('/api-keys')({
    head: () => ({
        meta: [
            { title: 'API keys · DevTools' },
            {
                name: 'description',
                content: 'Get a free key to use the DevTools tools from your own code.',
            },
            // The page can carry a one-time token in its fragment: keep it out of search engines
            { name: 'robots', content: 'noindex' },
        ],
    }),
    component: ApiKeysPage,
});
