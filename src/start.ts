import { createMiddleware, createStart } from '@tanstack/react-start';

import { languageFor, loadLanguage } from '@/lib/language';

const hideDatabaseErrors = createMiddleware({ type: 'function' }).server(async ({ next }) => {
    try {
        return await next();
    } catch (error) {
        if (!(error instanceof Error) || !error.message.startsWith('Failed query')) throw error;
        console.error(error);
        throw new Error('Something went wrong on our side. Try again in a moment.');
    }
});

const readyLanguage = createMiddleware().server(async ({ next, request }) => {
    await loadLanguage(languageFor(request.headers.get('cookie') ?? ''));
    return next();
});

export const startInstance = createStart(() => ({
    requestMiddleware: [readyLanguage],
    functionMiddleware: [hideDatabaseErrors],
}));
