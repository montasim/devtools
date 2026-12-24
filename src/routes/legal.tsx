import { createFileRoute } from '@tanstack/react-router';

import LegalPage from '@/components/app-pages/legal-page';
import { pageHead } from '@/lib/page-head';

export const Route = createFileRoute('/legal')({
    head: () => pageHead('Privacy and terms', '/legal'),
    validateSearch: (search: Record<string, unknown>) => ({
        document: search.document === 'terms' ? 'terms' : 'privacy',
    }),
    component: LegalRoute,
});
function LegalRoute() {
    const { document } = Route.useSearch();
    return <LegalPage state={document === 'terms' ? 'terms-document' : 'ready'} />;
}
