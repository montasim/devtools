import { createFileRoute } from '@tanstack/react-router';

import { ALL_TOOLS, GROUPS } from '@/lib/catalog';
import { GAMES } from '@/lib/games';
import { TOPICS } from '@/lib/reference';
import { SITE } from '@/lib/site';

const PAGES = [
    '/',
    '/ai',
    '/on-device-ai',
    '/games',
    '/reference',
    '/share',
    '/short',
    '/mcp',
    '/settings/keys',
    '/legal',
];

const addresses = () => [
    ...new Set([
        ...PAGES,
        ...GROUPS.filter((group) => group.id !== 'ai').map((group) => `/browse/${group.id}`),
        ...ALL_TOOLS.map((hit) => `/tools/${hit.tool.id}`),
        ...GAMES.map((game) => `/games/${game.id}`),
        ...TOPICS.map((topic) => `/reference/${topic.id}`),
    ]),
];

export const Route = createFileRoute('/sitemap.xml')({
    server: {
        handlers: {
            GET: () =>
                new Response(
                    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${addresses()
                        .map((path) => `<url><loc>${SITE}${path}</loc></url>`)
                        .join('')}</urlset>\n`,
                    {
                        headers: {
                            'Content-Type': 'application/xml; charset=utf-8',
                            'Cache-Control': 'public, max-age=3600',
                        },
                    },
                ),
        },
    },
});
