import {
    BookOpen01Icon,
    Bookmark02Icon,
    GameController01Icon,
    Home01Icon,
    Link01Icon,
    McpServerIcon,
    Settings02Icon,
    Share08Icon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';

import { GROUPS, matchTools } from '@/lib/catalog';
import { t } from '@/lib/language';
import { folded } from '@/lib/language-forms';
import { askedTopics, TOPIC_LOOKS } from '@/lib/reference';
import { typos } from '@/lib/typos';

export const PAGE_PATHS = {
    Home: '/',
    'AI workspace': '/ai',
    Library: '/library',
    Share: '/share',
    'URL shortener': '/short',
    MCP: '/mcp',
    Games: '/games',
    Reference: '/reference',
    'Free hosting': '/reference/free-hosting',
    'Free domains': '/reference/free-domains',
    'Useful skills': '/reference/useful-skills',
    Settings: '/settings',
} as const;

export type PageLabel = keyof typeof PAGE_PATHS;

export function isPageLabel(label: string): label is PageLabel {
    return label in PAGE_PATHS;
}

const PAGE_WORDS = {
    Home: { icon: Home01Icon, words: ['home page', 'start page'] },
    'AI workspace': { icon: SparklesIcon, words: ['ai chat', 'chat with ai', 'assistant'] },
    Library: { icon: BookOpen01Icon, words: ['my library', 'saved items', 'saved results'] },
    MCP: { icon: McpServerIcon, words: ['mcp server', 'connect claude'] },
    Games: { icon: GameController01Icon, words: ['play a game'] },
    Reference: { icon: Bookmark02Icon, words: ['useful links', 'free stuff'] },
    Settings: {
        icon: Settings02Icon,
        words: [
            'preferences',
            'dark mode',
            'theme',
            'language settings',
            'keyboard shortcuts',
            'font size',
        ],
    },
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
    const asked = folded(query.trim());
    if (asked.length < 2) return [];
    const topics = askedTopics(query).map(({ label }) => ({
        label: label as PageLabel,
        icon: TOPIC_LOOKS[label].icon,
    }));
    const pages = Object.entries(PAGE_WORDS)
        .filter(([label, page]) => {
            const names = [folded(label), folded(t(label))];
            return asked.length < 3
                ? names.some((name) => name.startsWith(asked))
                : names.some((name) => name.includes(asked)) ||
                      (asked.length > 5 && names.some((name) => typos(asked, name) < 2)) ||
                      page.words.some((word) => asked.includes(word) || word.startsWith(asked));
        })
        .map(([label, page]) => ({ label: label as PageLabel, icon: page.icon }));
    return [...topics, ...pages];
}

console.assert(
    pagesFor('shorten this url')[0]?.label === 'URL shortener' &&
        pagesFor('url short')[0]?.label === 'URL shortener' &&
        pagesFor('json').length === 0 &&
        pagesFor('settings')[0]?.label === 'Settings' &&
        pagesFor('setings')[0]?.label === 'Settings' &&
        pagesFor('ai')[0]?.label === 'AI workspace' &&
        pagesFor('chat')[0]?.label === 'AI workspace' &&
        pagesFor('library')[0]?.label === 'Library' &&
        pagesFor('pastebin')[0]?.label === 'Share' &&
        pagesFor('share text')[0]?.label === 'Share',
    'pages are found by their name and words',
);

export function toolIdFor(name: string): string | undefined {
    const wanted = name.toLowerCase();
    const exact = GROUPS.flatMap((group) => group.sections)
        .flatMap((section) => section.tools)
        .find((tool) => tool.name.toLowerCase() === wanted);
    return exact?.id ?? matchTools(name, 1)[0]?.tool.id;
}

console.assert(toolIdFor('JSON Validator') !== undefined, 'tools are found by their name');
