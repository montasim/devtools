import { createFileRoute } from '@tanstack/react-router';

import { LibraryPage } from '@/features/library/components/library-page';
import { LibrarySkeleton } from '@/features/library/components/library-skeleton';

/** /library — everything lives in this browser, so the page renders on the client only. */
export const Route = createFileRoute('/library')({
    ssr: false,
    head: () => ({ meta: [{ title: 'Library · DevTools' }] }),
    component: LibraryPage,
    // Shown by the server (the page itself only renders in the browser) and while it loads
    pendingComponent: LibrarySkeleton,
});
