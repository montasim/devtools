import { createFileRoute } from '@tanstack/react-router';

import ShortPage from '@/components/app-pages/short-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/short')({
    head: () =>
        pageHead(
            'URL shortener',
            '/short',
            'Make a short link, see its clicks and stop it when you want.',
        ),
    component: () => <ShortPage state="live" />,
});
