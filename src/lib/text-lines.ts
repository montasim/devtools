import { STOP_WORDS } from '@/lib/meaning';
import { characterCount } from '@/lib/text-counts';

export const CLEAN_STEPS = {
    'trim-lines': 'Trim each line',
    spaces: 'Single spaces',
    empty: 'Drop empty lines',
    duplicates: 'Drop duplicates',
    numbers: 'Drop line numbers',
    tags: 'Strip HTML tags',
    quotes: 'Straight quotes',
    urls: 'Remove web addresses',
    emails: 'Remove email addresses',
    'duplicates-any-case': 'Drop duplicates, any case',
    sort: 'Sort A → Z',
    'sort-desc': 'Sort Z → A',
    'sort-length': 'Sort by length',
    reverse: 'Reverse order',
} as const;

export type CleanStep = keyof typeof CLEAN_STEPS;

export const CLEAN_STEP_HINTS: Record<CleanStep, string> = {
    'trim-lines': 'Remove spaces at the start and end of each line',
    spaces: 'Turn runs of spaces and tabs into one space',
    empty: 'Remove blank lines',
    duplicates: 'Keep the first copy of each repeated line',
    numbers: 'Remove “1.”, “2)” or “[3]” at the start of lines',
    tags: 'Remove HTML tags like <b> and <p>',
    quotes: 'Turn curly quotes and … into plain ones',
    urls: 'Delete http, https and www links from the lines',
    emails: 'Delete email addresses from the lines',
    'duplicates-any-case': 'Keep the first copy of lines that differ only in capitals',
    sort: 'Put the lines in order, numbers counted as numbers',
    'sort-desc': 'Put the lines in reverse order, Z first',
    'sort-length': 'Put the shortest lines first',
    reverse: 'Turn the order upside down, last line first',
};

export const CLEAN_STEP_IDS = Object.keys(CLEAN_STEPS) as [CleanStep, ...CleanStep[]];

const NATURAL = new Intl.Collator('en', { numeric: true });

export const TAG =
    /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?[a-z][^\s/>]*(?:[^>"']|"[^"]*"|'[^']*')*>|<![a-z][^>]*>/gi;

const ENTITIES: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: '\u00a0',
    copy: '©',
    reg: '®',
    trade: '™',
    hellip: '…',
    mdash: '—',
    ndash: '–',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”',
    euro: '€',
    pound: '£',
    middot: '·',
};

const decodeEntities = (text: string) =>
    text.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (whole, decimal, hex, name: string) => {
        const code = decimal ? Number(decimal) : hex ? parseInt(hex, 16) : undefined;
        if (code !== undefined)
            return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
        return ENTITIES[name.toLowerCase()] ?? whole;
    });

const BLOCK_BREAK =
    /<br\s*\/?>|<\/(?:p|div|li|h[1-6]|tr|section|article|header|footer|blockquote|pre|ul|ol|table|dt|dd)\s*>/gi;

export const stripTags = (text: string) =>
    decodeEntities(
        text
            .replace(BLOCK_BREAK, (tag) => `${tag}\uE000`)
            .replace(TAG, '')
            .replace(/\uE000+(?=[ \t]*(?:\n|$))/g, '')
            .replace(/\uE000+/g, '\n'),
    );

export const stripTagLines = (lines: string[]) => stripTags(lines.join('\n')).split('\n');

export const straightQuotes = (line: string) =>
    line.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/…/g, '...');

export const LINE_NUMBER = /^(\s*)(?:\d+[.)|](?=\s)|\[\d+\]|\(\d+\)|\d+\t)[ \t]*(?=\S)/;

export const dropLineNumber = (line: string) => line.replace(LINE_NUMBER, '$1');

export const singleSpaces = (line: string) => line.replace(/[ \t\u00a0]+/g, ' ');

export function cleanLines(lines: string[], steps: readonly CleanStep[]) {
    const on = new Set(steps);
    let result = lines;
    if (on.has('tags')) result = stripTagLines(result);
    if (on.has('quotes')) result = result.map(straightQuotes);
    if (on.has('numbers')) result = result.map(dropLineNumber);
    if (on.has('urls')) result = result.map((line) => removeAll(line, EXTRACTORS.urls));
    if (on.has('emails')) result = result.map((line) => removeAll(line, EXTRACTORS.emails));
    if (on.has('spaces')) result = result.map(singleSpaces);
    if (on.has('trim-lines')) result = result.map((line) => line.trim());
    if (on.has('empty')) result = result.filter((line) => line.trim());
    if (on.has('duplicates')) result = [...new Set(result)];
    if (on.has('duplicates-any-case')) result = uniqueLines(result, true);
    if (on.has('sort')) result = [...result].sort(NATURAL.compare);
    if (on.has('sort-desc')) result = [...result].sort(NATURAL.compare).reverse();
    if (on.has('sort-length'))
        result = [...result].sort(
            (a, b) => characterCount(a) - characterCount(b) || NATURAL.compare(a, b),
        );
    if (on.has('reverse')) result = [...result].reverse();
    return result;
}

const removeAll = (
    line: string,
    { pattern, tidy }: { pattern: RegExp; tidy: (match: string) => string },
) =>
    line.replace(new RegExp(`[ \\t]*(?:${pattern.source})`, pattern.flags), (match) => {
        const found = match.trimStart();
        return found.slice(tidy(found).length);
    });

export function uniqueLines(lines: string[], ignoreCase: boolean) {
    const seen = new Set<string>();
    return lines.filter((line) => {
        const key = ignoreCase ? line.toLowerCase() : line;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

const tidyUrl = (match: string) => {
    const value = match.replace(/[.,;:!?]+$/, '');
    const opened = value.match(/\(/g)?.length ?? 0;
    const closed = value.match(/\)/g)?.length ?? 0;
    return value.endsWith(')') && closed > opened ? value.slice(0, -1) : value;
};

export const EXTRACTORS = {
    urls: { pattern: /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, tidy: tidyUrl },
    emails: {
        pattern: /[\w.!#$%&'*+/=?^{}|~`-]+@(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}/gi,
        tidy: (match: string) => match,
    },
    hashtags: {
        pattern: /(?<![\p{L}\p{N}_&/])#(?=[\p{N}_]*[\p{L}\p{M}])[\p{L}\p{M}\p{N}_]+/gu,
        tidy: (match: string) => match,
    },
    mentions: {
        pattern: /(?<![\p{L}\p{N}_.+-])@[\p{L}\p{M}\p{N}_]+/gu,
        tidy: (match: string) => match,
    },
    numbers: {
        pattern:
            /(?<![\p{L}\p{N}.])\d+(?:\.\d+){2,}(?![.\d])|(?:(?<![\p{L}\p{N}])[+-])?(?<![\p{L}\p{N}.])(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?(?:e[+-]?\d+(?!\p{L}))?|(?<![\p{L}\p{N}.])[+-]?\.\d+/giu,
        tidy: (match: string) => match,
    },
    phones: {
        pattern:
            /(?<![\w+])(?:\+?\d{1,3}[ .-]?(?:\(0\)[ .-]?)?)?(?:\(\d{2,4}\)|\d{2,4})(?:[ .-]?\d{2,4})?[ .-]?\d{3,5}(?!\w)/g,
        tidy: (match: string) => match,
        keep: (match: string) => /^(?:\D*\d){7,15}\D*$/.test(match),
    },
};

export function extract(text: string, kind: keyof typeof EXTRACTORS, unique = false) {
    const extractor = EXTRACTORS[kind];
    const source =
        kind === 'urls' || kind === 'emails'
            ? text
            : text.replace(EXTRACTORS.urls.pattern, ' ').replace(EXTRACTORS.emails.pattern, ' ');
    const found = [...source.matchAll(extractor.pattern)].map(([match]) => extractor.tidy(match));
    const kept = 'keep' in extractor ? found.filter(extractor.keep) : found;
    return unique ? uniqueLines(kept, kind !== 'numbers' && kind !== 'phones') : kept;
}

const MARKS: Record<string, string> = {
    ' ': '·',
    '\t': '→',
    '\r': '␍',
    '\u00a0': '⍽',
    '\u200b': '[ZWSP]',
    '\u200c': '[ZWNJ]',
    '\u200d': '[ZWJ]',
    '\ufeff': '[BOM]',
    '\u2060': '[WJ]',
    '\u00ad': '[SHY]',
};

export const showWhitespace = (line: string) =>
    `${line.replace(/[ \t\r\u00a0\u200b-\u200d\ufeff\u2060\u00ad]/g, (char) => MARKS[char] ?? char)}`;

export const removeInvisible = (line: string) =>
    line.replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/\u00a0/g, ' ');

export function whitespaceCounts(lines: string[]) {
    const text = lines.join('\n');
    return {
        tabs: text.match(/\t/g)?.length ?? 0,
        noBreak: text.match(/\u00a0/g)?.length ?? 0,
        invisible: text.match(/[\u200b-\u200d\ufeff\u2060\u00ad]/g)?.length ?? 0,
        trailing: lines.reduce(
            (sum, line) => sum + (line.match(/[ \t]+(?=\r?$)/)?.[0].length ?? 0),
            0,
        ),
    };
}

export function repeatedWords(text: string, ignoreCommon = false, shortest = 1) {
    const words =
        text
            .normalize('NFC')
            .replace(/<[^>]*>/g, ' ')
            .match(/[\p{L}\p{M}\p{N}'’-]+/gu) ?? [];
    const found = new Map<string, { word: string; uses: number; next: number; first: number }>();
    words.forEach((word, index) => {
        const key = word.toLowerCase();
        const entry = found.get(key) ?? { word: key, uses: 0, next: 0, first: index + 1 };
        entry.uses += 1;
        if (index && words[index - 1]?.toLowerCase() === key) entry.next += 1;
        found.set(key, entry);
    });
    return [...found.values()]
        .filter(
            (entry) =>
                entry.uses > 1 &&
                [...entry.word].length >= shortest &&
                !(ignoreCommon && STOP_WORDS.has(entry.word)),
        )
        .sort((a, b) => b.next - a.next || b.uses - a.uses || a.first - b.first);
}

console.assert(
    cleanLines(
        ['  1. banana  ', '', '2. apple', '3.   banana'],
        ['trim-lines', 'spaces', 'empty', 'numbers', 'duplicates', 'sort'],
    ).join('\n') === 'apple\nbanana',
    'clean runs every step in its fixed order',
);
console.assert(
    cleanLines(
        ['Mail ann@x.io or see https://x.io today', 'Apple', 'apple', 'kiwi'],
        ['emails', 'urls', 'duplicates-any-case', 'sort-length', 'reverse'],
    ).join('|') === 'Mail or see today|Apple|kiwi',
    'new clean steps: addresses removed, duplicates in any case, longest first',
);
console.assert(cleanLines(['b', 'a', 'c'], ['sort-desc']).join() === 'c,b,a', 'sort Z to A');
console.assert(
    extract('Go to https://example.com/a_(b)). or www.x.io,', 'urls').join() ===
        'https://example.com/a_(b),www.x.io',
    'urls drop trailing punctuation and an unmatched bracket',
);
console.assert(
    extract('mail ana@northwind.io, not @sam', 'emails').join() === 'ana@northwind.io',
    'emails',
);
console.assert(extract('a@b.io and @sam', 'mentions').join() === '@sam', 'mentions skip emails');
console.assert(
    extract('#Go #go #stop', 'hashtags', true).join() === '#Go,#stop',
    'unique keeps the first of each, any case',
);
console.assert(
    extract('Call +44 20 7946 0958 or +1 (415) 555-2671.', 'phones').join() ===
        '+44 20 7946 0958,+1 (415) 555-2671',
    'phones',
);
console.assert(
    extract('paid 42 dollars, call +1 555 0100.', 'phones').join() === '+1 555 0100',
    'a short local number with a country code is a phone number',
);
console.assert(showWhitespace('a\tb ') === 'a→b·', 'whitespace marks');
console.assert(
    removeInvisible('a\u200bb\u00a0c\ufeff') === 'ab c',
    'zero-width characters go, no-break spaces become spaces',
);
console.assert(
    repeatedWords('It was the the best of of times')
        .map((entry) => `${entry.word}${entry.uses}${entry.next}`)
        .join() === 'the21,of21',
    'repeated words',
);
console.assert(
    repeatedWords('<b>bold</b> and <b>more</b>').length === 0,
    'HTML tags are not words',
);
console.assert(
    repeatedWords('the cat and the cat and a dog dog', true, 3)
        .map((entry) => entry.word)
        .join() === 'dog,cat',
    'common and short words can be left out',
);

console.assert(
    cleanLines(['(see https://x.io/docs). Next', 'Visit www.y.org.'], ['urls']).join('|') ===
        '(see). Next|Visit.' &&
        cleanLines(
            ['3.5 apples', '  2.  Visit', '2024: a year', '3 < 5 and 6 > 4'],
            ['numbers', 'tags'],
        ).join('|') === '3.5 apples|  Visit|2024: a year|3 < 5 and 6 > 4',
    'cleaning keeps punctuation, decimals, indents and comparisons',
);
console.assert(
    stripTags(
        '<a title="a>b" href="/x">x</a> if a < b and c > d <!-- a > b -->kept<script>alert(1)</script><p\nclass="y">z</p>',
    ) === 'x if a < b and c > d keptz',
    'tags go, comparisons, comments and scripts are handled',
);
console.assert(
    extract(
        '1,204 on 2024-03-14, pages 10-20, v2 costs -3.5 and .5; COVID-19',
        'numbers',
    ).join() === '1,204,2024,03,14,10,20,-3.5,.5,19' &&
        extract('#launch at https://a.io/#frag, #1 &#39; #día', 'hashtags').join() ===
            '#launch,#día' &&
        extract('Ring +44 (0)20 7946 0958', 'phones').join() === '+44 (0)20 7946 0958',
    'numbers keep thousands and skip dashes between numbers; hashtags skip links; phones keep the country code',
);
