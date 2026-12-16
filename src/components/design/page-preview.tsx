import type { ComponentType } from 'react';

import { PendingPage } from '@/components/page-types/pending-page';

const MODULES = import.meta.glob<{ default: ComponentType<{ state: string }> }>(
    '../app-pages/*-page.tsx',
    { eager: true },
);

const PAGES = Object.fromEntries(
    Object.entries(MODULES).map(([file, module]) => [
        file.replace(/^.*\/(.+)-page\.tsx$/, '$1'),
        module.default,
    ]),
);

export function PagePreview({ pageId, state }: { pageId: string; state: string }) {
    const Page = PAGES[pageId];
    return Page ? <Page state={state} /> : <PendingPage title="Unknown page" />;
}
