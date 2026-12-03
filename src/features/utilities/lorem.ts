/*
 * Lorem ipsum: placeholder text from the classic word list. Seeded, so the same settings and seed
 * give the same text (the API's examples, a saved page). The page and the REST API share it.
 */

export const LOREM_UNITS = [
    { value: 'paragraphs', label: 'Paragraphs' },
    { value: 'sentences', label: 'Sentences' },
    { value: 'words', label: 'Words' },
    { value: 'list', label: 'List items' },
] as const;
export type LoremUnit = (typeof LOREM_UNITS)[number]['value'];

export const LOREM_FORMATS = [
    { value: 'plain', label: 'Plain text' },
    { value: 'html', label: 'HTML' },
    { value: 'markdown', label: 'Markdown' },
] as const;
export type LoremFormat = (typeof LOREM_FORMATS)[number]['value'];

export const LOREM_MAX = { paragraphs: 50, sentences: 200, words: 2000, list: 100 } as const;

const OPENING = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';
const WORDS = (
    'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut ' +
    'labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris ' +
    'nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse ' +
    'cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui ' +
    'officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error ' +
    'voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo ' +
    'inventore veritatis quasi architecto beatae vitae dicta explicabo nemo ipsam quia voluptas ' +
    'aspernatur aut odit fugit consequuntur magni dolores eos ratione sequi nesciunt neque porro ' +
    'quisquam dolorem adipisci numquam eius modi tempora incidunt magnam aliquam quaerat'
).split(' ');

/** mulberry32: a small, fast PRNG; the same seed gives the same numbers. */
function random(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export interface LoremOptions {
    unit: LoremUnit;
    count: number;
    /** Begin with "Lorem ipsum dolor sit amet…". */
    start: boolean;
    format: LoremFormat;
    seed: number;
}

/** The pieces (paragraphs, sentences, words or list items), before formatting. */
export function loremParts({ unit, count, start, seed }: LoremOptions): string[] {
    const next = random(seed);
    const between = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
    const word = () => WORDS[Math.floor(next() * WORDS.length)];
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    let opened = !start;
    const sentence = () => {
        const words = Array.from({ length: between(6, 14) }, word);
        // A comma now and then, as in real text
        if (words.length > 8) words[between(3, words.length - 4)] += ',';
        if (!opened) {
            opened = true;
            return `${OPENING}, ${words.slice(0, 4).join(' ').replace(/,$/, '')}.`;
        }
        return `${cap(words.join(' ')).replace(/,$/, '')}.`;
    };
    const n = Math.max(1, Math.min(LOREM_MAX[unit], Math.floor(count)));
    switch (unit) {
        case 'words': {
            const list = Array.from({ length: n }, word);
            if (start)
                OPENING.toLowerCase()
                    .replace(',', '')
                    .split(' ')
                    .slice(0, n)
                    .forEach((w, i) => (list[i] = w));
            list[0] = cap(list[0]);
            return [list.join(' ')];
        }
        case 'sentences':
            return Array.from({ length: n }, sentence);
        case 'list':
            return Array.from({ length: n }, () => {
                if (!opened) {
                    opened = true;
                    return 'Lorem ipsum dolor sit amet';
                }
                return cap(Array.from({ length: between(2, 6) }, word).join(' '));
            });
        default:
            return Array.from({ length: n }, () =>
                Array.from({ length: between(3, 6) }, sentence).join(' '),
            );
    }
}

/** The text in the chosen format. */
export function lorem(o: LoremOptions): string {
    const parts = loremParts(o);
    if (o.unit === 'list')
        return o.format === 'html'
            ? `<ul>\n${parts.map((p) => `  <li>${p}</li>`).join('\n')}\n</ul>`
            : parts.map((p) => (o.format === 'markdown' ? `- ${p}` : p)).join('\n');
    if (o.unit === 'paragraphs' && o.format === 'html')
        return parts.map((p) => `<p>${p}</p>`).join('\n');
    if (o.unit === 'paragraphs') return parts.join('\n\n');
    const text = parts.join(' ');
    return o.format === 'html' ? `<p>${text}</p>` : text;
}

/** Words and characters in a text, for the result's header. */
export const loremStats = (text: string) => {
    const plain = text.replace(/<[^>]+>/g, '').replace(/^- /gm, '');
    return { words: plain.match(/\S+/g)?.length ?? 0, characters: plain.length };
};
