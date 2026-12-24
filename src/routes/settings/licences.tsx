import { createFileRoute } from '@tanstack/react-router';

import LicencesPage from '@/components/app-pages/licences-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/settings/licences')({
    head: () => pageHead('Licences', '/settings/licences'),
    component: LicencesPage,
});
