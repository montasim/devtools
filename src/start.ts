import { createMiddleware, createStart } from '@tanstack/react-start';

const hideDatabaseErrors = createMiddleware({ type: 'function' }).server(async ({ next }) => {
    try {
        return await next();
    } catch (error) {
        if (!(error instanceof Error) || !error.message.startsWith('Failed query')) throw error;
        console.error(error);
        throw new Error('Something went wrong on our side. Try again in a moment.');
    }
});

export const startInstance = createStart(() => ({ functionMiddleware: [hideDatabaseErrors] }));
