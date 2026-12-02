import { createFileRoute } from '@tanstack/react-router';

import { LegalPage } from '@/features/legal/components/legal-page';
import { privacyPolicy } from '@/features/legal/content/privacy';

/** /privacy — Privacy Policy. */
export const Route = createFileRoute('/privacy')({
    head: () => ({
        meta: [
            { title: `${privacyPolicy.title} · DevTools` },
            { name: 'description', content: privacyPolicy.description },
        ],
    }),
    component: PrivacyRoute,
});

function PrivacyRoute() {
    return <LegalPage doc={privacyPolicy} />;
}
