import { createRouter } from '@tanstack/react-router';

import CrashPage from '@/components/app-pages/crash-page';
import { UnknownAddress } from '@/components/app-pages/unknown-address';

import { routeTree } from './routeTree.gen';

export function getRouter() {
    return createRouter({
        routeTree,
        scrollRestoration: true,
        defaultPreload: 'intent',
        defaultErrorComponent: CrashPage,
        defaultNotFoundComponent: UnknownAddress,
    });
}

declare module '@tanstack/react-router' {
    interface Register {
        router: ReturnType<typeof getRouter>;
    }
}
