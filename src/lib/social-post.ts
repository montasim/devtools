type Value = string | number | boolean | undefined;

export type SocialPostKind = 'thread' | 'counter' | 'caption' | 'hashtags' | 'share';

export type SocialPost = { text: string; count: number; limit: number; position: string };

export type SocialPostResult = { posts: SocialPost[]; status: string; copy: string };

const LIMITS: Record<string, { name: string; limit: number }> = {
    x: { name: 'X', limit: 280 },
    threads: { name: 'Threads', limit: 500 },
    bluesky: { name: 'Bluesky', limit: 300 },
    mastodon: { name: 'Mastodon', limit: 500 },
    sms: { name: 'SMS', limit: 160 },
};

const SAFE_LINE = '⠀';
const URL_PATTERN = /https?:\/\/\S+/g;

const on = (value: Value) => value === true || value === 'On' || value === 'true';
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function characters(text: string) {
    return [...text].length;
}

function xLength(text: string) {
    return characters(text.replace(URL_PATTERN, 'x'.repeat(23)));
}

function sentences(text: string) {
    return (
        text
            .replace(/\s+/g, ' ')
            .trim()
            .match(/[^.!?…]+[.!?…]*\s*/g) ?? []
    ).map((part) => part.trim());
}

function words(text: string) {
    return text.split(/\s+/).filter(Boolean).length;
}

function marker(style: string, index: number, total: number) {
    if (style === 'none') return '';
    return style === 'parentheses' ? ` (${index}/${total})` : ` ${index}/${total}`;
}

export function splitThread(text: string, platform: string, numbering: string) {
    const target = LIMITS[platform] ?? LIMITS.x;
    const room = target.limit - (numbering === 'none' ? 0 : 8);
    const chunks: string[] = [];
    for (const sentence of sentences(text)) {
        const last = chunks[chunks.length - 1];
        if (last !== undefined && characters(`${last} ${sentence}`) <= room)
            chunks[chunks.length - 1] = `${last} ${sentence}`;
        else {
            let rest = sentence;
            while (characters(rest) > room) {
                const cut = rest.lastIndexOf(' ', room);
                const at = cut > 0 ? cut : room;
                chunks.push(rest.slice(0, at).trim());
                rest = rest.slice(at).trim();
            }
            if (rest) chunks.push(rest);
        }
    }
    const posts = chunks.map((chunk, index) => {
        const full = chunk + marker(numbering, index + 1, chunks.length);
        return {
            text: full,
            count: platform === 'x' ? xLength(full) : characters(full),
            limit: target.limit,
            position: '',
        };
    });
    return {
        posts,
        status: `${plural(posts.length, 'post')} for ${target.name} · ${numbering === 'none' ? 'not numbered' : 'numbered'}`,
        copy: posts.map((post) => post.text).join('\n\n'),
    };
}

export function countText(text: string): SocialPostResult {
    const total = characters(text);
    const posts = Object.values(LIMITS).map((target) => {
        const count = target.name === 'X' ? xLength(text) : total;
        return {
            text: text,
            count,
            limit: target.limit,
            position:
                count <= target.limit
                    ? `${target.name} · fits`
                    : `${target.name} · ${count - target.limit} over`,
        };
    });
    return {
        posts,
        status: `${plural(words(text), 'word')} · ${plural(sentences(text).length, 'sentence')}`,
        copy: text,
    };
}

const HASHTAG = /#[\p{L}\p{N}_]+/gu;

export function formatCaption(text: string, values: Record<string, Value>): SocialPostResult {
    const trim = on(values.trimLines);
    const collapse = on(values.collapseSpaces);
    const move = on(values.moveHashtags);
    const safe = on(values.safeLines);
    const keepBlank = on(values['keep-blank-lines']);
    const separator = String(values.separator ?? 'dots');
    const tags: string[] = [];
    const lines = text.split('\n').flatMap((line) => {
        let next = move
            ? line.replace(HASHTAG, (tag) => {
                  tags.push(tag);
                  return '';
              })
            : line;
        if (collapse) next = next.replace(/[ \t]{2,}/g, ' ');
        if (trim) next = next.trim();
        else if (move) next = next.replace(/\s+$/, '');
        return line.trim() && !next.trim() ? [] : [next];
    });
    const kept: string[] = [];
    let blankRun = 0;
    let removed = 0;
    for (const line of lines) {
        if (line.trim()) {
            blankRun = 0;
            kept.push(line);
            continue;
        }
        blankRun += 1;
        if (!keepBlank && blankRun > 1) {
            removed += 1;
            continue;
        }
        kept.push('');
    }
    while (kept.length && !kept[kept.length - 1]?.trim()) kept.pop();
    if (tags.length) {
        const tagLine = tags.join(' ');
        if (separator === 'inline' && kept.length) kept[kept.length - 1] += ` ${tagLine}`;
        else if (separator === 'blank') kept.push('', tagLine);
        else kept.push('.', '.', '.', tagLine);
    }
    const blanks = kept.filter((line) => line === '').length;
    const shown = kept.map((line) => (safe && line === '' ? SAFE_LINE : line)).join('\n');
    const notes = [
        safe
            ? `${plural(blanks, 'blank line')} made safe`
            : `${plural(blanks, 'blank line')} as typed`,
        tags.length ? `${plural(tags.length, 'hashtag')} moved to the end` : 'hashtags in place',
    ];
    if (removed) notes.push(`${removed} extra blank ${removed === 1 ? 'line' : 'lines'} removed`);
    return {
        posts: [{ text: shown, count: characters(shown), limit: 2200, position: 'Instagram' }],
        status: notes.join(' · '),
        copy: shown,
    };
}

function camel(word: string) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function formatHashtags(text: string, values: Record<string, Value>): SocialPostResult {
    const style = String(values.hashtagCase ?? 'camel');
    const maximum = Math.max(1, Math.round(Number(values.maximum) || 30));
    const seen = new Set<string>();
    let duplicates = 0;
    let tags: string[] = [];
    for (const part of text.split(/[,\n]+/)) {
        const pieces = part
            .replace(/#/g, ' ')
            .split(/[^\p{L}\p{N}_]+/u)
            .filter(Boolean);
        if (!pieces.length) continue;
        const body =
            style === 'lower'
                ? pieces.join('').toLowerCase()
                : style === 'typed'
                  ? pieces.join('')
                  : pieces.length === 1 && /[a-z][A-Z]/.test(pieces[0] ?? '')
                    ? `${pieces[0]?.charAt(0).toUpperCase()}${pieces[0]?.slice(1)}`
                    : pieces.map(camel).join('');
        const key = body.toLowerCase();
        if (seen.has(key)) {
            duplicates += 1;
            continue;
        }
        seen.add(key);
        tags.push(`#${body}`);
    }
    if (on(values.sort)) tags = [...tags].sort((a, b) => a.localeCompare(b));
    const cut = Math.max(0, tags.length - maximum);
    tags = tags.slice(0, maximum);
    const line = tags.join(' ');
    const notes = [`${style === 'typed' ? 'as typed' : `${style} case`}`];
    if (on(values.sort)) notes.push('sorted A–Z');
    if (duplicates) notes.push(`${plural(duplicates, 'duplicate')} removed`);
    if (cut) notes.push(`${cut} over the maximum left out`);
    return {
        posts: [
            {
                text: line,
                count: tags.length,
                limit: maximum,
                position: plural(characters(line), 'character'),
            },
        ],
        status: notes.join(' · '),
        copy: line,
    };
}

const EXPIRY: Record<string, string> = {
    '1h': 'Expires in 1 hour',
    '1d': 'Expires in 1 day',
    '7d': 'Expires in 7 days',
    '30d': 'Expires in 30 days',
    never: 'Never expires',
};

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
    if (/^<\?xml|^<[a-z]+[\s>]/i.test(start))
        return /<html|<div|<p[\s>]/i.test(start) ? 'html' : 'xml';
    if (/^#{1,6} |\n[-*] |\*\*[^*]+\*\*/.test(start)) return 'markdown';
    if (/^select |^insert |^create table /i.test(start)) return 'sql';
    return 'text';
}

const FORMAT_NAMES: Record<string, string> = {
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

export function shareLink(text: string, values: Record<string, Value>): SocialPostResult {
    const chosen = String(values.format ?? 'auto');
    const format = chosen === 'auto' ? detectFormat(text) : chosen;
    const name = FORMAT_NAMES[format] ?? format;
    const title = typeof values.title === 'string' ? values.title.trim() : '';
    const locked = typeof values.password === 'string' && values.password.length > 0;
    const expiry = EXPIRY[String(values.expiry ?? '1d')] ?? EXPIRY['1d'];
    const link = 'devtools.app/s/k7Rv9q';
    const card = [
        title || 'Untitled share',
        link,
        `${expiry} · ${locked ? 'password required' : 'no password'}`,
    ].join('\n');
    return {
        posts: [{ text: card, count: characters(text), limit: 500000, position: 'Share link' }],
        status: `Link ready · ${chosen === 'auto' ? `${name}, detected` : name}`,
        copy: `https://${link}`,
    };
}

export function socialPost(kind: SocialPostKind, text: string, values: Record<string, Value>) {
    if (kind === 'counter') return countText(text);
    if (kind === 'caption') return formatCaption(text, values);
    if (kind === 'hashtags') return formatHashtags(text, values);
    if (kind === 'share') return shareLink(text, values);
    return splitThread(text, String(values.platform ?? 'x'), String(values.numbering ?? 'plain'));
}

console.assert(
    splitThread('One. Two.', 'x', 'plain').posts[0]?.text === 'One. Two. 1/1',
    'short text fits one post',
);
console.assert(
    splitThread('a '.repeat(300), 'sms', 'none').posts.length > 1,
    'sms splits long text',
);
console.assert(
    xLength('see https://example.com/a/very/long/path') === 27,
    'links count as 23 on X',
);
console.assert(
    formatCaption('Hi #a\n\n\nBye', {
        moveHashtags: true,
        trimLines: true,
        separator: 'inline',
        safeLines: false,
    }).copy === 'Hi\n\nBye #a',
    'hashtags move to the end and extra blank lines go',
);
console.assert(
    formatCaption('A\n\nB', { safeLines: true }).copy === `A\n${SAFE_LINE}\nB`,
    'blank lines become safe',
);
console.assert(
    formatHashtags('web dev, Web Dev, #DevTools', { hashtagCase: 'camel' }).copy ===
        '#WebDev #DevTools',
    'camel case and duplicates',
);
console.assert(
    formatHashtags('b, a', { sort: true, hashtagCase: 'lower' }).copy === '#a #b',
    'sort',
);
console.assert(detectFormat('{"a":1}') === 'json', 'detects JSON');
console.assert(
    !shareLink('x', { password: 'secret' }).posts[0]?.text.includes('secret'),
    'password is never shown',
);
