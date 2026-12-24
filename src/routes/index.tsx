import { createFileRoute } from '@tanstack/react-router';

import HomePage from '@/components/app-pages/home-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/')({
    head: () => pageHead('DevTools', '/'),
    component: () => <HomePage state="ready" />,
});
