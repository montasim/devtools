import { createFileRoute } from '@tanstack/react-router';

import { HomePage } from '@/features/home/components/home-page';

/** The homepage brings tool shortcuts, file routing and recent work together. */
export const Route = createFileRoute('/')({
    head: () => ({
        meta: [
            { title: 'DevTools · Free developer tools that run in your browser' },
            {
                name: 'description',
                content:
                    'Format JSON, encode Base64, test a regex and more. Free developer tools that run in your browser: no installs, no sign-ups, your data stays on your device. Also a REST API and an MCP server for your code and AI assistants.',
            },
        ],
    }),
    component: HomePage,
});
