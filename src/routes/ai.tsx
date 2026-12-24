import { createFileRoute } from '@tanstack/react-router';

import AiPage from '@/components/app-pages/ai-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/ai')({
    head: () =>
        pageHead(
            'AI workspace',
            '/ai',
            'Ask in your own words and DevTools picks the tool, fills it in and shows the result.',
        ),
    component: () => <AiPage state="ready" />,
});
