import { createFileRoute } from '@tanstack/react-router';

import { LegalPage } from '@/features/legal/components/legal-page';
import { termsOfService } from '@/features/legal/content/terms';

/** /terms — Terms of Service. */
export const Route = createFileRoute('/terms')({
    head: () => ({
        meta: [
            { title: `${termsOfService.title} · DevTools` },
            { name: 'description', content: termsOfService.description },
        ],
    }),
    component: TermsRoute,
});

function TermsRoute() {
    return <LegalPage doc={termsOfService} />;
}
