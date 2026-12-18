export const CLEAN_STEPS = {
    'trim-lines': 'Trim each line',
    spaces: 'Single spaces',
    empty: 'Drop empty lines',
    duplicates: 'Drop duplicates',
    numbers: 'Drop line numbers',
    tags: 'Strip HTML tags',
    quotes: 'Straight quotes',
    sort: 'Sort A → Z',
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
    sort: 'Put the lines in order, numbers counted as numbers',
};

export const CLEAN_STEP_IDS = Object.keys(CLEAN_STEPS) as [CleanStep, ...CleanStep[]];

const NATURAL = new Intl.Collator('en', { numeric: true });

export const stripTags = (line: string) => line.replace(/<[^>]*>/g, '');

export const straightQuotes = (line: string) =>
    line.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/…/g, '...');

export const dropLineNumber = (line: string) => line.replace(/^\s*(?:\d+[.)]|\[\d+\])\s*/, '');

export const singleSpaces = (line: string) => line.replace(/[ \t\u00a0]+/g, ' ');

export function cleanLines(lines: string[], steps: readonly CleanStep[]) {
    const on = new Set(steps);
    let result = lines;
    if (on.has('tags')) result = result.map(stripTags);
    if (on.has('quotes')) result = result.map(straightQuotes);
    if (on.has('numbers')) result = result.map(dropLineNumber);
    if (on.has('spaces')) result = result.map(singleSpaces);
    if (on.has('trim-lines')) result = result.map((line) => line.trim());
    if (on.has('empty')) result = result.filter((line) => line.trim());
    if (on.has('duplicates')) result = [...new Set(result)];
    if (on.has('sort')) result = [...result].sort(NATURAL.compare);
    return result;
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
        pattern: /(?<![\p{L}\p{N}_])#[\p{L}\p{M}\p{N}_]+/gu,
        tidy: (match: string) => match,
    },
    mentions: {
        pattern: /(?<![\p{L}\p{N}_.+-])@[\p{L}\p{M}\p{N}_]+/gu,
        tidy: (match: string) => match,
    },
    numbers: {
        pattern: /[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/gi,
        tidy: (match: string) => match,
    },
    phones: {
        pattern:
            /(?<![\w+])(?:\+?\d{1,3}[ .-])?(?:\(\d{2,4}\)|\d{2,4})[ .-]?\d{2,4}[ .-]?\d{3,5}(?!\w)/g,
        tidy: (match: string) => match,
    },
};

export function extract(text: string, kind: keyof typeof EXTRACTORS) {
    const { pattern, tidy } = EXTRACTORS[kind];
    return [...text.matchAll(pattern)].map(([match]) => tidy(match));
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
};

export const showWhitespace = (line: string) =>
    `${line.replace(/[ \t\r\u00a0\u200b-\u200d\ufeff]/g, (char) => MARKS[char] ?? char)}`;

export function whitespaceCounts(lines: string[]) {
    const text = lines.join('\n');
    return {
        tabs: text.match(/\t/g)?.length ?? 0,
        noBreak: text.match(/\u00a0/g)?.length ?? 0,
        invisible: text.match(/[\u200b-\u200d\ufeff]/g)?.length ?? 0,
        trailing: lines.reduce((sum, line) => sum + (line.match(/[ \t]+$/)?.[0].length ?? 0), 0),
    };
}

export function markdownLinks(text: string) {
    return [...text.matchAll(/(!?)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map(
        ([, image, label, url]) => ({
            label: label ?? '',
            url: url ?? '',
            image: image === '!',
            relative: !/^[a-z][a-z\d+.-]*:/i.test(url ?? ''),
        }),
    );
}

export function repeatedWords(text: string) {
    const words = text.match(/[\p{L}\p{M}\p{N}'’-]+/gu) ?? [];
    const found = new Map<string, { word: string; uses: number; next: number; first: number }>();
    words.forEach((word, index) => {
        const key = word.toLowerCase();
        const entry = found.get(key) ?? { word: key, uses: 0, next: 0, first: index + 1 };
        entry.uses += 1;
        if (index && words[index - 1]?.toLowerCase() === key) entry.next += 1;
        found.set(key, entry);
    });
    return [...found.values()]
        .filter((entry) => entry.uses > 1)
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
    extract('Call +44 20 7946 0958 or +1 (415) 555-2671.', 'phones').join() ===
        '+44 20 7946 0958,+1 (415) 555-2671',
    'phones',
);
console.assert(showWhitespace('a\tb ') === 'a→b·', 'whitespace marks');
console.assert(
    markdownLinks('[a](https://x.io) ![p](/i.png "t")')
        .map((link) => `${link.label}|${link.url}|${link.image}|${link.relative}`)
        .join() === 'a|https://x.io|false|false,p|/i.png|true|true',
    'markdown links',
);
console.assert(
    repeatedWords('It was the the best of of times')
        .map((entry) => `${entry.word}${entry.uses}${entry.next}`)
        .join() === 'the21,of21',
    'repeated words',
);
