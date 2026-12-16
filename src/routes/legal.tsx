import { createFileRoute } from '@tanstack/react-router';

import LegalPage from '@/components/app-pages/legal-page';

export const Route = createFileRoute('/legal')({
    validateSearch: (search: Record<string, unknown>) => ({
        document: search.document === 'terms' ? 'terms' : 'privacy',
    }),
    component: LegalRoute,
});
function LegalRoute() {
    const { document } = Route.useSearch();
    return <LegalPage state={document === 'terms' ? 'terms-document' : 'ready'} />;
}
