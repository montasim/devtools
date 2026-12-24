import { PAGE_PATHS } from '@/lib/app-routes';
import { findTool, matchTools, type ToolHit } from '@/lib/catalog';

export type AddressGuess = { label: string; href: string };

const PAGES: AddressGuess[] = [
    ...Object.entries(PAGE_PATHS).map(([label, href]) => ({ label, href })),
    { label: 'Favorites', href: '/favorites' },
    { label: 'Privacy and terms', href: '/legal' },
].filter((page) => page.href !== '/');

const POPULAR = ['json-studio', 'image-compressor', 'merge-pdf'];

function typos(a: string, b: string) {
    const rows = Array.from({ length: a.length + 1 }, (_, i) =>
        Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
    );
    for (let i = 1; i <= a.length; i += 1)
        for (let j = 1; j <= b.length; j += 1) {
            const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
            rows[i][j] = Math.min(
                rows[i - 1][j] + 1,
                rows[i][j - 1] + 1,
                rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
                swapped ? rows[i - 2][j - 2] + 1 : Infinity,
            );
        }
    return rows[a.length][b.length];
}

const close = (typed: string, real: string) => typos(typed, real) <= (real.length > 5 ? 2 : 1);

export function pageGuess(path: string): AddressGuess | undefined {
    const parts = path.toLowerCase().split('/').filter(Boolean);
    const [first = ''] = parts;
    const page = PAGES.find((one) => close(first, one.href.slice(1)));
    if (page && first !== 'tools') return page;
    const tool = findTool(parts.at(-1) ?? '')?.tool;
    return tool ? { label: tool.name, href: `/tools/${tool.id}` } : undefined;
}

function swaps(word: string) {
    return [...word.slice(1)].map(
        (_, index) => word.slice(0, index) + word[index + 1] + word[index] + word.slice(index + 2),
    );
}

export function addressWords(path: string) {
    return path
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 2 && word !== 'tools');
}

export function toolGuesses(path: string): { found: boolean; hits: ToolHit[] } {
    const hits = new Map<string, ToolHit>();
    for (const word of addressWords(path))
        for (const variant of [word, ...swaps(word)])
            for (const hit of matchTools(variant, 3)) hits.set(hit.tool.id, hit);
    const popular = POPULAR.map((id) => findTool(id)).filter((hit) => hit !== undefined);
    const all = new Map([...hits.values(), ...popular].map((hit) => [hit.tool.id, hit]));
    return { found: hits.size > 0, hits: [...all.values()].slice(0, 3) };
}

console.assert(
    pageGuess('/settings2')?.href === '/settings' &&
        pageGuess('/libary')?.href === '/library' &&
        pageGuess('/merge-pdf')?.href === '/tools/merge-pdf' &&
        pageGuess('/tools/jsno') === undefined,
    'an address close to a real page is recognized',
);
console.assert(
    toolGuesses('/tools/jsno-typo').hits[0]?.tool.name.startsWith('JSON') &&
        !toolGuesses('/x/y').found &&
        toolGuesses('/x/y').hits.length === 3,
    'a mistyped tool address suggests tools, and there are always three',
);
