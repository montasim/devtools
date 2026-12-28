import { createFileRoute } from '@tanstack/react-router';

import ReferencePage from '@/components/app-pages/reference-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/reference/')({
    head: () =>
        pageHead(
            'Reference',
            '/reference',
            'Free hosting, free domains and useful skills, each with its limits and its catch.',
        ),
    component: () => <ReferencePage state="ready" />,
});
