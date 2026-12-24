import { Link01Icon, Share08Icon } from '@hugeicons/core-free-icons';

import { GROUPS, matchTools } from '@/lib/catalog';

export const PAGE_PATHS = {
    Home: '/',
    'AI workspace': '/ai',
    Library: '/library',
    Share: '/share',
    'URL shortener': '/short',
    MCP: '/mcp',
    Games: '/games',
    Settings: '/settings',
} as const;

export type PageLabel = keyof typeof PAGE_PATHS;

export function isPageLabel(label: string): label is PageLabel {
    return label in PAGE_PATHS;
}

const PAGE_WORDS = {
    'URL shortener': {
        icon: Link01Icon,
        words: [
            'shorten',
            'short link',
            'short url',
            'tiny url',
            'tinyurl',
            'bitly',
            'link shorter',
        ],
    },
    Share: {
        icon: Share08Icon,
        words: [
            'share text',
            'share a note',
            'share code',
            'paste and share',
            'pastebin',
            'share with a link',
            'share with password',
            'expiring note',
            'text link',
        ],
    },
};

export function pagesFor(query: string) {
    const asked = query.trim().toLowerCase();
    if (asked.length < 3) return [];
    return Object.entries(PAGE_WORDS)
        .filter(
            ([label, page]) =>
                label.toLowerCase().includes(asked) ||
                page.words.some((word) => asked.includes(word) || word.startsWith(asked)),
        )
        .map(([label, page]) => ({ label: label as PageLabel, icon: page.icon }));
}

console.assert(
    pagesFor('shorten this url')[0]?.label === 'URL shortener' &&
        pagesFor('url short')[0]?.label === 'URL shortener' &&
        pagesFor('json').length === 0 &&
        pagesFor('pastebin')[0]?.label === 'Share' &&
        pagesFor('share text')[0]?.label === 'Share',
    'the URL shortener page is found by its words',
);

export function toolIdFor(name: string): string | undefined {
    const wanted = name.toLowerCase();
    const exact = GROUPS.flatMap((group) => group.sections)
        .flatMap((section) => section.tools)
        .find((tool) => tool.name.toLowerCase() === wanted);
    return exact?.id ?? matchTools(name, 1)[0]?.tool.id;
}

console.assert(toolIdFor('JSON Validator') !== undefined, 'tools are found by their name');
