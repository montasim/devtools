import { createFileRoute, notFound } from '@tanstack/react-router';

import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/design')({
    beforeLoad: () => {
        if (import.meta.env.PROD) throw notFound();
    },
    head: () => pageHead('Design'),
});
