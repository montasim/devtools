import { createFileRoute } from '@tanstack/react-router';

import SharePage from '@/components/app-pages/share-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/share')({
    head: () =>
        pageHead(
            'Share text',
            '/share',
            'Share text or code with a link that can expire or need a password.',
        ),
    component: () => <SharePage />,
});
