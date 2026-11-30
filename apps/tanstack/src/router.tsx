import { createRouter } from '@tanstack/react-router';

import { routeTree } from './routeTree.gen';

export function getRouter() {
    return createRouter({
        routeTree,
        scrollRestoration: true,
        defaultPreload: 'intent',
        defaultNotFoundComponent: () => (
            <div className="grid flex-1 place-items-center p-8 text-center">
                <div>
                    <h1 className="text-xl font-semibold">Page not found</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        That address doesn’t exist. Try the search (Ctrl K).
                    </p>
                </div>
            </div>
        ),
    });
}

declare module '@tanstack/react-router' {
    interface Register {
        router: ReturnType<typeof getRouter>;
    }
}
