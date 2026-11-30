import { createFileRoute } from '@tanstack/react-router';

import { LibraryPage } from '@/features/library/components/library-page';

/** /library — everything lives in this browser, so the page renders on the client only. */
export const Route = createFileRoute('/library')({
    ssr: false,
    head: () => ({ meta: [{ title: 'My library · DevTools' }] }),
    component: LibraryPage,
});
