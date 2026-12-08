import { readingDuration, textMetrics } from '@/features/json/engine/text-analysis';
import type { SocialTextSlug } from './specs';

export const THREAD_PLATFORMS = [
    { value: 'x', label: 'X / Twitter', limit: 280 },
    { value: 'threads', label: 'Threads', limit: 500 },
    { value: 'bluesky', label: 'Bluesky', limit: 300 },
    { value: 'mastodon', label: 'Mastodon (default)', limit: 500 },
    { value: 'sms', label: 'SMS (one segment)', limit: 160 },
] as const;
export type ThreadPlatform = (typeof THREAD_PLATFORMS)[number]['value'];
export const NUMBERING = ['plain', 'parentheses', 'none'] as const;
export const HASHTAG_CASE = ['camel', 'lower', 'typed'] as const;
export const TAG_SEPARATOR = ['dots', 'blank', 'inline'] as const;
export const UTM_FIELDS = [
    { key: 'source', label: 'Source', placeholder: 'newsletter', required: true },
    { key: 'medium', label: 'Medium', placeholder: 'email', required: true },
    { key: 'campaign', label: 'Campaign', placeholder: 'spring-launch', required: true },
    { key: 'id', label: 'Campaign ID', placeholder: 'spring-2026' },
    { key: 'term', label: 'Term', placeholder: 'summer shoes' },
    { key: 'content', label: 'Content', placeholder: 'header-button' },
] as const;
export interface SocialTextOptions {
    safeLines: boolean;
    trimLines: boolean;
    collapseSpaces: boolean;
    moveHashtags: boolean;
    separator: (typeof TAG_SEPARATOR)[number];
    hashtagCase: (typeof HASHTAG_CASE)[number];
    maximum: number;
    sort: boolean;
    platform: ThreadPlatform;
    numbering: (typeof NUMBERING)[number];
    allParams: boolean;
    removeFragment: boolean;
    source: string;
    medium: string;
    campaign: string;
    id: string;
    term: string;
    content: string;
}
export const SOCIAL_TEXT_DEFAULTS: SocialTextOptions = {
    safeLines: true,
    trimLines: true,
    collapseSpaces: true,
    moveHashtags: true,
    separator: 'dots',
    hashtagCase: 'camel',
    maximum: 30,
    sort: false,
    platform: 'x',
    numbering: 'plain',
    allParams: false,
    removeFragment: false,
    source: '',
    medium: '',
    campaign: '',
    id: '',
    term: '',
    content: '',
};
export const SOCIAL_MAX_TEXT = 120_000;
export const SAFE_BLANK = '\u2800';
const hashtag = /(?<![\p{L}\p{N}_/#])#[\p{L}\p{M}\p{N}_]+/gu;
const graphemes = new Intl.Segmenter();
const urls = /(?<![\w@])(?:https?:\/\/|www\.)[^\s<>"']+/gi;
function unique(items: string[]) {
    const seen = new Set<string>();
    return items.filter((item) => {
        const key = item.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function linesOf(text: string) {
    return text.replace(/\r\n?/g, '\n').split('\n');
}

export function formatCaption(text: string, options: SocialTextOptions) {
    const normalize = (line: string) => {
        const spacing = options.collapseSpaces ? line.replace(/[ \t\u00a0]+/g, ' ') : line;
        return options.trimLines ? spacing.trim() : spacing;
    };
    const tags = options.moveHashtags ? unique(text.match(hashtag) ?? []) : [];
    const source = options.moveHashtags ? text.replace(hashtag, '') : text;
    const lines = linesOf(source).map(normalize);
    const first = lines.findIndex((line) => line.trim() && line !== SAFE_BLANK);
    const last = lines.findLastIndex((line) => line.trim() && line !== SAFE_BLANK);
    const blank = options.safeLines ? SAFE_BLANK : '';
    const body =
        first === -1
            ? ''
            : lines
                  .slice(first, last + 1)
                  .map((line) => (!line.trim() || line === SAFE_BLANK ? blank : line))
                  .filter((line, index, all) => line !== blank || all[index - 1] !== blank)
                  .join('\n');
    if (!tags.length) return body;
    const separator =
        options.separator === 'dots'
            ? '\n' + blank + '\n.\n.\n.\n'
            : options.separator === 'blank'
              ? '\n' + blank + '\n'
              : '\n';
    return (body ? body + separator : '') + tags.join(' ');
}

export function formatHashtags(text: string, options: SocialTextOptions) {
    const entries = text.normalize('NFC').split(/[,;\n]+|\s+(?=#)/u);
    const result = entries.flatMap((entry) => {
        const words = entry.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
        const raw = words.join('');
        if (!raw || !/[\p{L}\p{N}]/u.test(raw)) return [];
        if (options.hashtagCase === 'lower') return ['#' + raw.toLowerCase()];
        if (options.hashtagCase === 'typed') return ['#' + raw];
        return [
            '#' +
                words
                    .map((word) => {
                        const [first, ...rest] = [...word];
                        return first.toUpperCase() + rest.join('');
                    })
                    .join(''),
        ];
    });
    const normalized = unique(result);
    if (options.sort) normalized.sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    return normalized.slice(0, options.maximum).join(' ');
}

const GSM = new Set([
    ...'@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
]);
const GSM_EXTENDED = new Set([...'\f^{}\\[~]|€']);
export function smsLength(text: string) {
    let length = 0;
    for (const character of text) {
        if (GSM.has(character)) length++;
        else if (GSM_EXTENDED.has(character)) length += 2;
        else return { used: text.length, limit: 70, multipart: 67, encoding: 'Unicode' };
    }
    return { used: length, limit: 160, multipart: 153, encoding: 'GSM-7' };
}

function linkSpans(text: string) {
    return [...text.matchAll(urls)].map((match) => {
        let value = match[0].replace(/[.,!?;:\]}]+$/g, '');
        const close = (value.match(/\)/g)?.length ?? 0) - (value.match(/\(/g)?.length ?? 0);
        if (close > 0) value = value.replace(new RegExp('\\){1,' + close + '}$'), '');
        return { start: match.index, end: match.index + value.length };
    });
}

function xWeight(value: string) {
    if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(value)) return 2;
    let weight = 0;
    for (const ch of value.normalize('NFC')) {
        const c = ch.codePointAt(0) ?? 0;
        weight +=
            c <= 4351 ||
            (c >= 8192 && c <= 8205) ||
            (c >= 8208 && c <= 8223) ||
            (c >= 8242 && c <= 8247)
                ? 1
                : 2;
    }
    return weight;
}

interface Atom {
    value: string;
    weight: number;
}
function atoms(text: string, platform: ThreadPlatform) {
    const spans = ['x', 'mastodon'].includes(platform) ? linkSpans(text) : [];
    const gsm = platform === 'sms' && smsLength(text).encoding === 'GSM-7';
    const parts: Atom[] = [];
    let link = 0;
    for (const { segment, index } of graphemes.segment(text)) {
        const current = spans[link];
        if (current && index >= current.end) link++;
        const span = spans[link];
        if (span && index >= span.start && index < span.end) {
            if (index === span.start)
                parts.push({ value: text.slice(span.start, span.end), weight: 23 });
        } else {
            const weight =
                platform === 'x'
                    ? xWeight(segment)
                    : platform === 'sms'
                      ? gsm
                          ? [...segment].reduce((sum, c) => sum + (GSM_EXTENDED.has(c) ? 2 : 1), 0)
                          : segment.length
                      : 1;
            parts.push({ value: segment, weight });
        }
    }
    return parts;
}
const totalWeight = (parts: Atom[]) => parts.reduce((sum, atom) => sum + atom.weight, 0);
const numberPost = (index: number, count: number, type: SocialTextOptions['numbering']) => {
    if (type === 'none') return '';
    const label = index + '/' + count;
    return type === 'parentheses' ? ' (' + label + ')' : ' ' + label;
};

export function splitThread(input: string, options: SocialTextOptions) {
    const text = input.trim();
    const platform = options.platform;
    const limit =
        platform === 'sms'
            ? smsLength(text).limit
            : (THREAD_PLATFORMS.find(({ value }) => value === platform)?.limit ?? 280);
    const parts = atoms(text, platform);
    const split = (digits: number) => {
        const reserved =
            options.numbering === 'none'
                ? 0
                : 2 * digits + (options.numbering === 'parentheses' ? 4 : 2);
        const posts: string[] = [];
        let start = 0;
        while (start < parts.length) {
            let end = start;
            let weight = 0;
            let wordBreak = start;
            let lineBreak = start;
            while (end < parts.length && weight + parts[end].weight <= limit - reserved) {
                weight += parts[end].weight;
                if (/^\s+$/u.test(parts[end].value)) {
                    wordBreak = end;
                    if (weight >= (limit - reserved) * 0.55 && /\n/.test(parts[end].value))
                        lineBreak = end;
                }
                end++;
            }
            if (end === start)
                throw new Error(
                    'A single character or link is too long for the selected platform.',
                );
            const cut =
                end === parts.length
                    ? end
                    : lineBreak > start
                      ? lineBreak
                      : wordBreak > start
                        ? wordBreak
                        : end;
            const post = parts
                .slice(start, cut)
                .map(({ value }) => value)
                .join('')
                .trim();
            if (post) posts.push(post);
            start = cut;
            while (start < parts.length && /^\s+$/u.test(parts[start].value)) start++;
        }
        return posts;
    };
    let digits = 1;
    let posts = split(digits);
    while (String(posts.length).length > digits) {
        digits = String(posts.length).length;
        posts = split(digits);
    }
    return posts.map((post, index) => {
        const label = post + numberPost(index + 1, posts.length, options.numbering);
        return { text: label, used: totalWeight(atoms(label, platform)), limit };
    });
}

export function socialCounts(text: string) {
    const metrics = textMetrics(text);
    const count = metrics.characters;
    const sms = smsLength(text);
    const common = (label: string, limit: number, note?: string) => ({
        label,
        limit,
        used: count,
        note,
    });
    return {
        characters: count,
        words: metrics.words,
        reading: readingDuration(metrics.words, 200),
        limits: [
            {
                ...common(
                    'X / Twitter post',
                    280,
                    'Links count as 23. Emoji and CJK typically count as two.',
                ),
                used: totalWeight(atoms(text, 'x')),
            },
            common('Threads post', 500),
            common('Bluesky post', 300),
            {
                ...common('Mastodon (default)', 500, 'Limits may vary by server.'),
                used: totalWeight(atoms(text, 'mastodon')),
            },
            common('Instagram caption', 2200),
            common('Instagram bio', 150),
            common('LinkedIn post', 3000),
            common('LinkedIn headline', 220),
            common('Facebook post', 63206),
            common('TikTok caption', 4000),
            common('YouTube title', 100),
            { ...common('YouTube description', 5000, 'UTF-8 bytes'), used: metrics.bytes },
            common('Pinterest description', 500),
            common('SEO title tag', 60, 'Preview guideline'),
            common('SEO meta description', 160, 'Preview guideline'),
            {
                label: 'SMS (one segment)',
                limit: sms.limit,
                used: sms.used,
                note: (() => {
                    const segments =
                        sms.used <= sms.limit
                            ? sms.used
                                ? 1
                                : 0
                            : Math.ceil(sms.used / sms.multipart);
                    return `${sms.encoding} · ${segments} ${segments === 1 ? 'segment' : 'segments'}`;
                })(),
            },
        ],
    };
}

const tracking =
    /^(?:utm_.+|fbclid|gclid|dclid|gclsrc|gbraid|wbraid|msclkid|twclid|ttclid|igshid|igsh|yclid|mc_cid|mc_eid|mkt_tok|_hsenc|_hsmi|_gl|li_fat_id|srsltid|vero_id|oly_anon_id|oly_enc_id)$/i;
const decode = (part: string) => {
    try {
        return decodeURIComponent(part.replace(/\+/g, ' '));
    } catch {
        return part;
    }
};
function linkOf(input: string) {
    const source = input.trim();
    let parsed: URL;
    try {
        parsed = new URL(source);
    } catch {
        throw new Error('Enter a complete HTTP or HTTPS URL.');
    }
    if (
        !/^https?:$/.test(parsed.protocol) ||
        !/^https?:\/\//i.test(source) ||
        /\s|[\u0000-\u001f\u007f]/u.test(source)
    )
        throw new Error('Enter a complete HTTP or HTTPS URL without spaces or control characters.');
    if (parsed.username || parsed.password)
        throw new Error('Remove the username and password from the URL.');
    const fragment = source.indexOf('#');
    const beforeFragment = fragment < 0 ? source : source.slice(0, fragment);
    const query = beforeFragment.indexOf('?');
    const base = query < 0 ? beforeFragment : beforeFragment.slice(0, query);
    const parameters =
        query < 0
            ? []
            : beforeFragment
                  .slice(query + 1)
                  .split('&')
                  .filter(Boolean);
    const entries = parameters.map((original) => {
        const equal = original.indexOf('=');
        const name = decode(equal < 0 ? original : original.slice(0, equal));
        return {
            original,
            name,
            value: equal < 0 ? '' : decode(original.slice(equal + 1)),
            tracking: tracking.test(name),
        };
    });
    return { base, fragment: fragment < 0 ? '' : source.slice(fragment), entries, parsed };
}

export function cleanSocialUrl(input: string, options: SocialTextOptions) {
    const link = linkOf(input);
    const removed = link.entries.filter((entry) => options.allParams || entry.tracking);
    const query = link.entries
        .filter((entry) => !options.allParams && !entry.tracking)
        .map(({ original }) => original);
    const output =
        link.base +
        (query.length ? '?' + query.join('&') : '') +
        (options.removeFragment ? '' : link.fragment);
    return {
        output,
        removed: removed.map(({ name }) => name),
        parts: {
            protocol: link.parsed.protocol,
            host: link.parsed.hostname,
            port: link.parsed.port,
            path: link.parsed.pathname,
            segments: link.parsed.pathname.split('/').filter(Boolean).map(decode),
            query: link.parsed.search,
            fragment: link.fragment,
            origin: link.parsed.origin,
        },
        query: link.entries.map(({ name, value, tracking }) => ({ name, value, tracking })),
    };
}

export function buildUtm(input: string, options: SocialTextOptions) {
    const link = linkOf(input);
    const fields = UTM_FIELDS.flatMap((field) => {
        const value = options[field.key].trim();
        if (!value && 'required' in field && field.required)
            throw new Error('Enter a UTM ' + field.label.toLowerCase() + '.');
        if (value.length > 250) throw new Error(field.label + ' must be at most 250 characters.');
        return value ? [['utm_' + field.key, value] as const] : [];
    });
    const replaced = new Set(fields.map(([key]) => key));
    const query = link.entries
        .filter(({ name }) => !replaced.has(name.toLowerCase()))
        .map(({ original }) => original);
    query.push(...fields.map(([key, value]) => key + '=' + encodeURIComponent(value)));
    return link.base + '?' + query.join('&') + link.fragment;
}

export function socialOutput(slug: SocialTextSlug, input: string, options: SocialTextOptions) {
    if (input.length > SOCIAL_MAX_TEXT) throw new Error('Enter at most 120,000 characters.');
    switch (slug) {
        case 'character-counter': {
            const counts = socialCounts(input);
            return {
                output: counts.limits
                    .map(({ label, used, limit }) => label + ': ' + used + '/' + limit)
                    .join('\n'),
                ...counts,
            };
        }
        case 'caption':
        case 'line-breaks':
            return { output: formatCaption(input, options) };
        case 'hashtags':
            return { output: formatHashtags(input, options) };
        case 'thread': {
            const posts = splitThread(input, options);
            return { output: posts.map(({ text }) => text).join('\n\n'), posts };
        }
        case 'url-cleaner':
            return cleanSocialUrl(input, options);
        case 'utm':
            return { output: buildUtm(input, options) };
    }
}
