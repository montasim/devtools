import { z } from 'zod';

import { defineTool, idleContext, ToolError } from '@/tools/define';

export type Platform = {
    id: string;
    name: string;
    limit: number;
    measure: (text: string) => number;
};

const URL_PATTERN = /https?:\/\/[^\s<>"']+/g;
const SAFE_LINE = '⠀';
const HASHTAG = /#[\p{L}\p{N}_]+/gu;

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const graphemes = (text: string) => [...segmenter.segment(text)].map((part) => part.segment);

export const codePoints = (text: string) => [...text].length;

const light = (point: number) =>
    point <= 4351 ||
    (point >= 8192 && point <= 8205) ||
    (point >= 8208 && point <= 8223) ||
    (point >= 8242 && point <= 8247);

export function xLength(text: string) {
    const links = text.match(URL_PATTERN) ?? [];
    const rest = text.replace(URL_PATTERN, '');
    const weight = graphemes(rest).reduce(
        (sum, part) => sum + ([...part].every((char) => light(char.codePointAt(0) ?? 0)) ? 1 : 2),
        0,
    );
    return weight + links.length * 23;
}

const mastodonLength = (text: string) =>
    codePoints(text.replace(URL_PATTERN, 'x'.repeat(23)).replace(/(@[\w.]+)@[\w.-]+\w/g, '$1'));

const GSM =
    '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM_EXTRA = '^{}\\[~]|€\f';

export function smsLength(text: string) {
    const chars = [...text];
    if (chars.every((char) => GSM.includes(char) || GSM_EXTRA.includes(char)))
        return chars.reduce((sum, char) => sum + (GSM_EXTRA.includes(char) ? 2 : 1), 0);
    return [...text].reduce((sum, char) => sum + (char.length === 2 ? 2 : 1), 0);
}

export const smsUnicode = (text: string) =>
    ![...text].every((char) => GSM.includes(char) || GSM_EXTRA.includes(char));

export function smsParts(text: string) {
    const used = smsLength(text);
    const unicode = smsUnicode(text);
    const one = unicode ? 70 : 160;
    const each = unicode ? 67 : 153;
    return { used, limit: one, parts: used <= one ? 1 : Math.ceil(used / each), unicode };
}

const THREAD_PLATFORMS: Record<string, Platform> = {
    x: { id: 'x', name: 'X', limit: 280, measure: xLength },
    threads: { id: 'threads', name: 'Threads', limit: 500, measure: codePoints },
    bluesky: {
        id: 'bluesky',
        name: 'Bluesky',
        limit: 300,
        measure: (text) => graphemes(text).length,
    },
    mastodon: { id: 'mastodon', name: 'Mastodon', limit: 500, measure: mastodonLength },
    sms: { id: 'sms', name: 'SMS', limit: 160, measure: smsLength },
};

export const threadPlatform = (id: string) =>
    THREAD_PLATFORMS[id] ?? (THREAD_PLATFORMS.x as Platform);

export const COUNTED: Platform[] = [
    THREAD_PLATFORMS.x as Platform,
    THREAD_PLATFORMS.threads as Platform,
    THREAD_PLATFORMS.bluesky as Platform,
    THREAD_PLATFORMS.mastodon as Platform,
    { id: 'linkedin', name: 'LinkedIn post', limit: 3000, measure: codePoints },
    { id: 'instagram', name: 'Instagram caption', limit: 2200, measure: codePoints },
    { id: 'facebook', name: 'Facebook post', limit: 63206, measure: codePoints },
    { id: 'tiktok', name: 'TikTok caption', limit: 4000, measure: codePoints },
    { id: 'youtube', name: 'YouTube title', limit: 100, measure: codePoints },
    { id: 'sms', name: 'SMS', limit: 160, measure: smsLength },
];

const plural = (count: number, word: string) =>
    `${count.toLocaleString('en')} ${word}${count === 1 ? '' : 's'}`;

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

const needText = (text: string, what = 'post') => {
    if (!text.trim())
        throw new ToolError(
            'Nothing to work on',
            `The input is empty. Write or paste your ${what}.`,
        );
};

export type PlatformCount = {
    name: string;
    used: number;
    limit: number;
    fits: boolean;
    note: string;
};

export function platformCounts(text: string): PlatformCount[] {
    return COUNTED.map((platform) => {
        if (platform.id === 'sms') {
            const sms = smsParts(text);
            return {
                name: 'SMS',
                used: sms.used,
                limit: sms.limit,
                fits: sms.parts === 1,
                note:
                    sms.parts === 1
                        ? `fits one message${sms.unicode ? ' · Unicode, 70 per message' : ''}`
                        : `${sms.parts} messages${sms.unicode ? ' · Unicode, 67 each' : ' · 153 each'}`,
            };
        }
        const used = platform.measure(text);
        return {
            name: platform.name,
            used,
            limit: platform.limit,
            fits: used <= platform.limit,
            note:
                used <= platform.limit
                    ? `${(platform.limit - used).toLocaleString('en')} left`
                    : `${(used - platform.limit).toLocaleString('en')} over`,
        };
    });
}

export const countLine = (count: PlatformCount) =>
    `${`${count.name}`.padEnd(18)}${`${count.used.toLocaleString('en')} / ${count.limit.toLocaleString('en')}`.padEnd(16)}${count.note}`;

export const socialCharacterCounter = defineTool({
    id: 'social-character-counter',
    description:
        'Count a social post against the limits of X (links count as 23, emoji and CJK as 2), Threads, Bluesky, Mastodon, LinkedIn, Instagram, Facebook, TikTok, YouTube titles and SMS (GSM or Unicode messages), saying what is left or how much is over.',
    input: 'text',
    output: 'text',
    options: z.object({}),
    run: (text: string) => {
        needText(text);
        return platformCounts(text).map(countLine).join('\n');
    },
    summary: (result, _, text) => {
        const over = result.split('\n').filter((line) => line.endsWith(' over')).length;
        return [
            `${plural(codePoints(text), 'character')} · ${plural(words(text), 'word')}`,
            over ? `Too long for ${plural(over, 'platform')}` : 'Fits every platform',
        ];
    },
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'social', slug: 'character-counter' },
    examples: [
        {
            input: 'Hello from DevTools! 🚀 https://example.com',
            options: {},
            result: [
                'X                 47 / 280        233 left',
                'Threads           42 / 500        458 left',
                'Bluesky           42 / 300        258 left',
                'Mastodon          46 / 500        454 left',
                'LinkedIn post     42 / 3,000      2,958 left',
                'Instagram caption 42 / 2,200      2,158 left',
                'Facebook post     42 / 63,206     63,164 left',
                'TikTok caption    42 / 4,000      3,958 left',
                'YouTube title     42 / 100        58 left',
                'SMS               43 / 70         fits one message · Unicode, 70 per message',
            ].join('\n'),
        },
    ],
});

function sentences(text: string) {
    return text
        .replace(/\s+/g, ' ')
        .trim()
        .split(/(?<=[.!?…]["”’)\]]*) /)
        .filter(Boolean);
}

const marker = (style: string, index: number, total: number) =>
    style === 'none' ? '' : style === 'parentheses' ? ` (${index}/${total})` : ` ${index}/${total}`;

function cutToFit(text: string, room: number, measure: (text: string) => number) {
    const pieces: string[] = [];
    let rest = text;
    while (measure(rest) > room) {
        const parts = graphemes(rest);
        let low = 1;
        let high = parts.length;
        while (low < high) {
            const mid = Math.ceil((low + high) / 2);
            if (measure(parts.slice(0, mid).join('')) <= room) low = mid;
            else high = mid - 1;
        }
        const head = parts.slice(0, low).join('');
        const space = head.lastIndexOf(' ');
        const at = space > 0 ? space : head.length;
        pieces.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
    }
    if (rest) pieces.push(rest);
    return pieces;
}

function chunksFor(text: string, room: number, measure: (text: string) => number) {
    const chunks: string[] = [];
    for (const sentence of sentences(text)) {
        const last = chunks.at(-1);
        if (last !== undefined && measure(`${last} ${sentence}`) <= room)
            chunks[chunks.length - 1] = `${last} ${sentence}`;
        else chunks.push(...cutToFit(sentence, room, measure));
    }
    return chunks;
}

export function splitThread(text: string, platformId: string, numbering: string) {
    const platform = threadPlatform(platformId);
    const whole = chunksFor(text, platform.limit, platform.measure);
    if (whole.length <= 1) return whole;
    let total = 1;
    let chunks: string[] = [];
    for (let pass = 0; pass < 4; pass++) {
        const room = platform.limit - platform.measure(marker(numbering, total, total));
        chunks = chunksFor(text, room, platform.measure);
        if (chunks.length === total || numbering === 'none') break;
        total = chunks.length;
    }
    return chunks.map((chunk, index) => chunk + marker(numbering, index + 1, chunks.length));
}

console.assert(
    splitThread('One. Two.', 'x', 'plain').join('|') === 'One. Two.',
    'text that fits in one post is not numbered',
);

console.assert(
    splitThread('Write to ann@site.com. See https://a.co/b?c=1 for 3.5 tips.', 'x', 'plain')[0] ===
        'Write to ann@site.com. See https://a.co/b?c=1 for 3.5 tips.',
    'addresses, links and decimals are never cut at their dots',
);

const THREAD_OPTIONS = z.object({
    platform: z
        .enum(['x', 'threads', 'bluesky', 'mastodon', 'sms'])
        .default('x')
        .describe('Where the posts go: its character limit and how it counts'),
    numbering: z
        .enum(['plain', 'parentheses', 'none'])
        .default('plain')
        .describe('Number each post as 1/3, (1/3) or not at all'),
});

export const threadSplitter = defineTool({
    id: 'thread-splitter',
    description:
        'Split long text into a thread of posts that each fit the platform limit (X, Threads, Bluesky, Mastodon or SMS), breaking between sentences, then between words, and numbering the posts. Posts are separated by a blank line.',
    input: 'text',
    output: 'text',
    options: THREAD_OPTIONS,
    run: (text: string, options) => {
        needText(text);
        return splitThread(text, options.platform, options.numbering).join('\n\n');
    },
    summary: (result, options) => {
        const platform = threadPlatform(options.platform);
        const posts = result.split('\n\n');
        const longest = Math.max(...posts.map(platform.measure));
        return [
            posts.length === 1
                ? `Fits in 1 post for ${platform.name}`
                : `${plural(posts.length, 'post')} for ${platform.name} · ${options.numbering === 'none' ? 'not numbered' : 'numbered'}`,
            `Longest ${longest} of ${platform.limit}`,
        ];
    },
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'social', slug: 'thread' },
    examples: [
        {
            input: 'We shipped the new release today. It is faster, smaller and works offline. Thanks to everyone who tested it!',
            options: { platform: 'sms' },
            result: 'We shipped the new release today. It is faster, smaller and works offline. Thanks to everyone who tested it!',
        },
        {
            input: `${'Short sentence here. '.repeat(16)}The end.`,
            options: { platform: 'bluesky', numbering: 'parentheses' },
            result: [
                `${'Short sentence here. '.repeat(14)}(1/2)`,
                `${'Short sentence here. '.repeat(2)}The end. (2/2)`,
            ].join('\n\n'),
        },
    ],
});

const CAPTION_OPTIONS = z.object({
    safeLines: z
        .boolean()
        .default(true)
        .describe('Put an invisible character on blank lines so Instagram keeps them'),
    trimLines: z.boolean().default(true).describe('Remove spaces at the start and end of lines'),
    collapseSpaces: z.boolean().default(true).describe('Turn runs of spaces into one'),
    moveHashtags: z.boolean().default(true).describe('Move every hashtag to the end'),
    separator: z
        .enum(['dots', 'blank', 'inline'])
        .default('dots')
        .describe('Before the moved hashtags: three dot lines, a blank line, or the last line'),
    'keep-blank-lines': z
        .boolean()
        .default(false)
        .describe('Keep runs of blank lines instead of one'),
});

export function formatCaption(text: string, options: z.infer<typeof CAPTION_OPTIONS>) {
    const tags: string[] = [];
    const lines = text
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .flatMap((line) => {
            let next = options.moveHashtags
                ? line.replace(HASHTAG, (tag) => {
                      tags.push(tag);
                      return '';
                  })
                : line;
            if (options.collapseSpaces) next = next.replace(/[ \t]{2,}/g, ' ');
            if (options.trimLines) next = next.trim();
            else if (options.moveHashtags) next = next.replace(/\s+$/, '');
            if (line.replaceAll(SAFE_LINE, '').trim() === '') return [''];
            return line.trim() && !next.trim() ? [] : [next];
        });
    const kept: string[] = [];
    let blankRun = 0;
    for (const line of lines) {
        if (line.trim()) {
            blankRun = 0;
            kept.push(line);
            continue;
        }
        blankRun += 1;
        if (!options['keep-blank-lines'] && blankRun > 1) continue;
        kept.push('');
    }
    while (kept.length && !kept[0]?.trim()) kept.shift();
    while (kept.length && !kept.at(-1)?.trim()) kept.pop();
    const unique = tags.filter(
        (tag, index) =>
            tags.findIndex((other) => other.toLowerCase() === tag.toLowerCase()) === index,
    );
    if (unique.length) {
        const tagLine = unique.join(' ');
        if (options.separator === 'inline' && kept.length) kept[kept.length - 1] += ` ${tagLine}`;
        else if (options.separator === 'blank' || !kept.length)
            kept.push(...(kept.length ? [''] : []), tagLine);
        else kept.push('.', '.', '.', tagLine);
    }
    return kept.map((line) => (options.safeLines && line === '' ? SAFE_LINE : line)).join('\n');
}

console.assert(
    formatCaption('Hi #food #Food', CAPTION_OPTIONS.parse({})).endsWith('#food'),
    'a repeated hashtag keeps its first spelling',
);

const captionSummary = (result: string, input: string) => {
    const length = codePoints(result);
    const tags = result.match(HASHTAG)?.length ?? 0;
    const notes = [
        `${plural(length, 'character')} of 2,200 · ${plural(tags, 'hashtag')}`,
        `${plural(result.split('\n').filter((line) => line === SAFE_LINE).length, 'blank line')} kept`,
    ];
    if (length > 2200) notes.push(`${(length - 2200).toLocaleString('en')} over Instagram’s limit`);
    if (tags > 30) notes.push('Instagram allows 30 hashtags');
    if (input.split('\n').length !== result.split('\n').length && notes.length < 3)
        notes.push(`${plural(input.split('\n').length, 'line')} → ${result.split('\n').length}`);
    return notes;
};

export const captionFormatter = defineTool({
    id: 'caption-formatter',
    description:
        'Tidy an Instagram or LinkedIn caption: keep blank lines with an invisible character, trim lines, collapse spaces, and move hashtags to the end without duplicates. Says when it is over 2,200 characters or 30 hashtags.',
    input: 'text',
    output: 'text',
    options: CAPTION_OPTIONS,
    run: (text: string, options) => {
        needText(text, 'caption');
        return formatCaption(text, options);
    },
    summary: (result, _, input) => captionSummary(result, input),
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'social', slug: 'caption' },
    examples: [
        {
            input: 'A new release.\n\nSee what changed!   #DevTools',
            options: {},
            result: `A new release.\n${SAFE_LINE}\nSee what changed!\n.\n.\n.\n#DevTools`,
        },
        {
            input: 'Hi #a\n\n\n\nBye #a #b',
            options: { separator: 'inline', safeLines: false },
            result: 'Hi\n\nBye #a #b',
        },
    ],
});

export const lineBreakFormatter = defineTool({
    id: 'line-break-formatter',
    description:
        'Make line breaks survive when the text is pasted into Instagram or LinkedIn: blank lines get an invisible character, extra blank lines and stray spaces go.',
    input: 'text',
    output: 'text',
    options: CAPTION_OPTIONS,
    run: (text: string, options) => {
        needText(text, 'text');
        return formatCaption(text, options);
    },
    summary: (result, _, input) => captionSummary(result, input),
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'social', slug: 'line-breaks' },
    examples: [
        {
            input: 'First paragraph\n\nSecond paragraph',
            options: { moveHashtags: false },
            result: `First paragraph\n${SAFE_LINE}\nSecond paragraph`,
        },
    ],
});

const HASHTAG_OPTIONS = z.object({
    hashtagCase: z
        .enum(['camel', 'lower', 'typed'])
        .default('camel')
        .describe('CamelCase each word, all lower case, or keep the case as typed'),
    maximum: z.number().int().min(1).max(200).default(30).describe('Most hashtags to keep'),
    sort: z.boolean().default(false).describe('Sort the hashtags A to Z'),
});

const camel = (word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

export function hashtagsOf(text: string, options: z.infer<typeof HASHTAG_OPTIONS>) {
    const seen = new Set<string>();
    let duplicates = 0;
    let tags: string[] = [];
    for (const part of text.split(/[,;\n]+/)) {
        const pieces = part
            .replace(/#/g, ' ')
            .split(/[^\p{L}\p{N}_]+/u)
            .filter(Boolean);
        if (!pieces.length) continue;
        const body =
            options.hashtagCase === 'lower'
                ? pieces.join('').toLowerCase()
                : options.hashtagCase === 'typed'
                  ? pieces.join('')
                  : pieces.length === 1 && /\p{Ll}\p{Lu}/u.test(pieces[0] ?? '')
                    ? `${pieces[0]?.charAt(0).toUpperCase()}${pieces[0]?.slice(1)}`
                    : pieces.map(camel).join('');
        if (/^\d+$/.test(body)) continue;
        const key = body.toLowerCase();
        if (seen.has(key)) {
            duplicates += 1;
            continue;
        }
        seen.add(key);
        tags.push(`#${body}`);
    }
    if (options.sort) tags = [...tags].sort((a, b) => a.localeCompare(b));
    return {
        tags: tags.slice(0, options.maximum),
        duplicates,
        cut: Math.max(0, tags.length - options.maximum),
    };
}

export const hashtagFormatter = defineTool({
    id: 'hashtag-formatter',
    description:
        'Turn topics separated by commas or lines into unique hashtags: CamelCase, lower case or as typed, duplicates removed, optionally sorted, up to a maximum. Numbers alone are skipped because they don’t work as hashtags.',
    input: 'text',
    output: 'text',
    options: HASHTAG_OPTIONS,
    run: (text: string, options) => {
        needText(text, 'topics');
        const { tags } = hashtagsOf(text, options);
        if (!tags.length)
            throw new ToolError(
                'No topics found',
                'Type words or phrases, separated by commas or new lines. Numbers alone and punctuation don’t make hashtags.',
            );
        return tags.join(' ');
    },
    summary: (result, options, input) => {
        const { duplicates, cut } = hashtagsOf(input, options);
        const notes = [
            `${plural(result.split(' ').length, 'hashtag')} · ${plural(codePoints(result), 'character')}`,
        ];
        if (duplicates) notes.push(`${plural(duplicates, 'duplicate')} removed`);
        if (cut) notes.push(`${cut} over the maximum left out`);
        return notes;
    },
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'social', slug: 'hashtags' },
    examples: [
        {
            input: 'Open source, DevTools, open SOURCE',
            options: {},
            result: '#OpenSource #DevTools',
        },
        {
            input: 'web dev\nCafé life\n2026\nbooks',
            options: { hashtagCase: 'lower', sort: true, maximum: 2 },
            result: '#books #cafélife',
        },
    ],
});

export const SHARE_FORMATS = [
    'auto',
    'text',
    'json',
    'markdown',
    'yaml',
    'xml',
    'html',
    'csv',
    'sql',
    'css',
    'code',
] as const;

export function detectFormat(text: string) {
    const start = text.trim();
    if (/^[[{]/.test(start)) {
        try {
            JSON.parse(start);
            return 'json';
        } catch {
            return 'text';
        }
    }
    if (/^<\?xml/i.test(start)) return 'xml';
    if (/^<(!doctype html|html|head|body|div|p|section|span)[\s>]/i.test(start)) return 'html';
    if (/^<[a-z][\w-]*[\s>]/i.test(start)) return 'xml';
    if (/^(select|insert|update|delete|create|with)\s/i.test(start)) return 'sql';
    if (/^#{1,6} |\n#{1,6} |^[-*] |\n[-*] |\*\*[^*\n]+\*\*|\[[^\]]+\]\([^)]+\)/.test(start))
        return 'markdown';
    if (/^[\w.-]+:\s/m.test(start) && !/[{};]/.test(start) && start.split('\n').length > 1)
        return 'yaml';
    if (/^[^{}\n]+\{[^}]*:[^}]*;[^}]*\}/.test(start)) return 'css';
    const lines = start.split('\n');
    if (
        lines.length > 1 &&
        lines.every((line) => line.split(',').length === lines[0]?.split(',').length) &&
        (lines[0]?.split(',').length ?? 0) > 1
    )
        return 'csv';
    return 'text';
}

export const FORMAT_NAMES: Record<string, string> = {
    text: 'Plain text',
    json: 'JSON',
    markdown: 'Markdown',
    yaml: 'YAML',
    xml: 'XML',
    html: 'HTML',
    csv: 'CSV',
    sql: 'SQL',
    css: 'CSS',
    code: 'Code',
};

export const SHARE_LIMIT = 1_000_000;

export const shareText = defineTool({
    id: 'share-text',
    description:
        'Share text through a link that expires: the format is detected for display, and a password can be required. The text is stored on the DevTools server until the link expires or is stopped.',
    input: 'text',
    output: 'text',
    options: z.object({
        title: z.string().max(80).default('').describe('A title shown above the shared text'),
        format: z.enum(SHARE_FORMATS).default('auto').describe('How the shared text is shown'),
        expiry: z
            .enum(['1h', '1d', '7d', '30d', 'never'])
            .default('1d')
            .describe('When the link stops working'),
    }),
    run: (text: string) => {
        needText(text, 'text');
        if (codePoints(text) > SHARE_LIMIT)
            throw new ToolError(
                'Too long to share',
                `A link holds up to ${SHARE_LIMIT.toLocaleString('en')} characters; this text has ${codePoints(text).toLocaleString('en')}.`,
            );
        return text;
    },
    summary: (result, options) => {
        const format = options.format === 'auto' ? detectFormat(result) : options.format;
        return [
            `${FORMAT_NAMES[format] ?? format}${options.format === 'auto' ? ', detected' : ''} · ${plural(codePoints(result), 'character')}`,
        ];
    },
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'network',
    runsIn: 'page',
    examples: [{ input: '{"release":"2.4.0"}', options: {}, result: '{"release":"2.4.0"}' }],
});

for (const tool of [
    socialCharacterCounter,
    threadSplitter,
    captionFormatter,
    lineBreakFormatter,
    hashtagFormatter,
]) {
    for (const example of tool.examples) {
        const got = tool.run(
            example.input,
            tool.options.parse(example.options) as never,
            idleContext(),
        );
        console.assert(got === example.result, `${tool.id}: ${JSON.stringify(got)}`);
    }
}

console.assert(
    xLength('see https://example.com/a/very/long/path') === 27,
    'links count as 23 on X',
);
console.assert(xLength('日本') === 4 && xLength('👍🏽') === 2, 'CJK and emoji count as two on X');
console.assert(smsParts('a'.repeat(161)).parts === 2 && smsParts('ä€').used === 3, 'GSM messages');
console.assert(smsParts('🙂').limit === 70, 'emoji make a Unicode SMS');
console.assert(
    splitThread('a'.repeat(700), 'x', 'plain').every((post) => xLength(post) <= 280),
    'a word longer than a post is cut to fit',
);
console.assert(
    splitThread(
        'Go to https://example.com/' + 'x'.repeat(40) + ' now. '.repeat(60),
        'x',
        'plain',
    ).every((post) => xLength(post) <= 280),
    'posts with links fit as X counts them',
);
console.assert(
    detectFormat('{"a":1}') === 'json' &&
        detectFormat('# Title\n\ntext') === 'markdown' &&
        detectFormat('SELECT 1') === 'sql' &&
        detectFormat('a,b\n1,2') === 'csv' &&
        detectFormat('just words') === 'text',
    'share text detects the format',
);
