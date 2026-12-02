import { createFileRoute } from '@tanstack/react-router';

import { LegalPage } from '@/features/legal/components/legal-page';
import { disclaimer } from '@/features/legal/content/disclaimer';

/** /disclaimer — Disclaimer. */
export const Route = createFileRoute('/disclaimer')({
    head: () => ({
        meta: [
            { title: `${disclaimer.title} · DevTools` },
            { name: 'description', content: disclaimer.description },
        ],
    }),
    component: DisclaimerRoute,
});

function DisclaimerRoute() {
    return <LegalPage doc={disclaimer} />;
}
