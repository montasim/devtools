import { createFileRoute } from '@tanstack/react-router';

import { LegalPage } from '@/features/legal/components/legal-page';
import { cookiePolicy } from '@/features/legal/content/cookies';

/** /cookies — Cookie Policy. */
export const Route = createFileRoute('/cookies')({
    head: () => ({
        meta: [
            { title: `${cookiePolicy.title} · DevTools` },
            { name: 'description', content: cookiePolicy.description },
        ],
    }),
    component: CookiesRoute,
});

function CookiesRoute() {
    return <LegalPage doc={cookiePolicy} />;
}
