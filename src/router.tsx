import { createRouter } from '@tanstack/react-router';

import { ErrorPage, NotFoundPage } from './components/layout/page-states';
import { routeTree } from './routeTree.gen';

export function getRouter() {
    return createRouter({
        routeTree,
        scrollRestoration: true,
        defaultPreload: 'intent',
        // An address that doesn't exist, or a page that breaks: a proper state with ways forward
        defaultNotFoundComponent: NotFoundPage,
        defaultErrorComponent: ErrorPage,
    });
}

declare module '@tanstack/react-router' {
    interface Register {
        router: ReturnType<typeof getRouter>;
    }
}
