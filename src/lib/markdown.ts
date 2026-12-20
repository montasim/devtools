import { Marked, type Token, type Tokens } from 'marked';
import TurndownService from 'turndown';

import { layoutCss, type PageLayout } from '@/lib/page-layout';
import { wordsOf } from '@/lib/text-counts';

const page = new Marked({ gfm: true, breaks: true });
const plain = new Marked({ gfm: true });

export const renderMarkdown = (text: string) => page.parse(text, { async: false }).trimEnd();

export type MarkdownStats = {
    words: number;
    chars: number;
    lines: number;
    headings: number;
    minutes: number;
};

export function markdownParts(text: string) {
    const parts = { headings: 0, tables: 0, links: 0, images: 0 };
    plain.walkTokens(plain.lexer(text), (token) => {
        if (token.type === 'heading') parts.headings++;
        if (token.type === 'table') parts.tables++;
        if (token.type === 'link') parts.links++;
        if (token.type === 'image') parts.images++;
    });
    return parts;
}

export function markdownLinks(text: string) {
    const links: { label: string; url: string; image: boolean; relative: boolean }[] = [];
    plain.walkTokens(plain.lexer(text), (token) => {
        if (token.type !== 'link' && token.type !== 'image') return;
        const { href, text: label } = token as Tokens.Link;
        links.push({
            label,
            url: href,
            image: token.type === 'image',
            relative: !/^[a-z][a-z\d+.-]*:/i.test(href),
        });
    });
    return links;
}

export function markdownStats(text: string): MarkdownStats {
    const words = wordsOf(
        plain
            .parse(text, { async: false })
            .replace(/<[^>]+>/g, ' ')
            .replace(/&(?:amp|lt|gt|quot|#39);/g, 'x'),
    ).length;
    return {
        words,
        chars: text.length,
        lines: text ? text.split('\n').length : 0,
        headings: markdownParts(text).headings,
        minutes: Math.max(1, Math.round(words / 200)),
    };
}

export const escapeHtml = (text: string) =>
    text.replace(
        /[&<>"']/g,
        (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch,
    );

const MARKDOWN_CSS = `
:root{color-scheme:light;--fg:#1e293b;--muted:#64748b;--line:#e2e8f0;--soft:#f8fafc;--code:#f1f5f9;--link:#16a34a}
.dark{color-scheme:dark;--fg:#e2e8f0;--muted:#94a3b8;--line:rgba(255,255,255,.1);--soft:rgba(255,255,255,.04);--code:rgba(255,255,255,.08);--link:#4ade80}
html{background:transparent}
body{margin:0;padding:20px 24px;font:14px/1.7 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg);word-wrap:break-word}
h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.4em 0 .5em;font-weight:650}
h1{font-size:1.75em;padding-bottom:.3em;border-bottom:1px solid var(--line)}
h2{font-size:1.4em;padding-bottom:.25em;border-bottom:1px solid var(--line)}
h3{font-size:1.15em}
body>:first-child{margin-top:0}
p,ul,ol,blockquote,pre,table{margin:0 0 1em}
ul,ol{padding-left:1.6em}
li+li{margin-top:.2em}
a{color:var(--link);text-decoration:none}
a:hover{text-decoration:underline}
code{font:12.5px/1.6 "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;background:var(--code);padding:.15em .4em;border-radius:5px}
pre{background:var(--code);padding:12px 14px;border-radius:10px;overflow:auto}
pre code{background:none;padding:0}
blockquote{margin-left:0;padding:.2em 1em;color:var(--muted);border-left:3px solid var(--line)}
hr{border:0;border-top:1px solid var(--line);margin:1.6em 0}
table{border-collapse:collapse;display:block;overflow:auto}
th,td{border:1px solid var(--line);padding:6px 12px;text-align:left}
th{background:var(--soft);font-weight:600}
img{max-width:100%}
input[type=checkbox]{margin-right:.4em}
@media print{body{padding:0}a{color:inherit;text-decoration:underline}}`;

export const plainTextHtml = (text: string) =>
    `<div style="white-space: pre-wrap; overflow-wrap: anywhere">${escapeHtml(text)}</div>`;

export function markdownPage(
    body: string,
    {
        dark = false,
        title = 'Document',
        layout,
        remoteImages = true,
    }: { dark?: boolean; title?: string; layout?: PageLayout; remoteImages?: boolean } = {},
) {
    return `<!doctype html>
<html lang="en"${dark ? ' class="dark"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${
        remoteImages
            ? ''
            : '\n<meta http-equiv="Content-Security-Policy" content="img-src data: blob:">'
    }
<base target="_blank">
<title>${escapeHtml(title)}</title>
<style>${MARKDOWN_CSS}</style>${layout ? `\n<style>${layoutCss(layout)}</style>` : ''}
</head>
<body>
${body}
</body>
</html>`;
}

const turndown = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    hr: '---',
});
const escapeMarkdown = turndown.escape.bind(turndown);
turndown.escape = (text: string) => escapeMarkdown(text).replace(/<(?=[a-z/!?])/gi, '\\<');
turndown.remove(['script', 'style', 'iframe', 'object', 'template', 'noscript', 'textarea']);
turndown.addRule('strikethrough', {
    filter: ['del', 's'],
    replacement: (content) => `~~${content}~~`,
});
turndown.addRule('checkbox', {
    filter: (node) => node.nodeName === 'INPUT' && node.getAttribute('type') === 'checkbox',
    replacement: (_, node) => ((node as Element).hasAttribute('checked') ? '[x]' : '[ ]'),
});
turndown.addRule('listItem', {
    filter: 'li',
    replacement: (content, node, options) => {
        const parent = node.parentNode as Element | null;
        const ordered = parent?.nodeName === 'OL';
        const start = Number(parent?.getAttribute('start') ?? 1);
        const index = parent ? Array.prototype.indexOf.call(parent.children, node) : 0;
        const prefix = ordered ? `${start + index}. ` : `${options.bulletListMarker} `;
        const body = content
            .replace(/^\n+/, '')
            .replace(/\n+$/, '')
            .replace(/\n/g, `\n${' '.repeat(prefix.length)}`)
            .replace(/[ \t]+$/gm, '');
        return prefix + body + (node.nextSibling ? '\n' : '');
    },
});
turndown.addRule('table', {
    filter: 'table',
    replacement: (_, node) => {
        const rows: string[][] = [];
        const walk = (element: Element) => {
            for (const child of Array.from(element.children)) {
                if (child.nodeName === 'TR')
                    rows.push(
                        Array.from(child.children)
                            .filter((cell) => cell.nodeName === 'TD' || cell.nodeName === 'TH')
                            .map((cell) =>
                                turndown
                                    .turndown(cell.innerHTML)
                                    .replace(/\s*\n+\s*/g, ' ')
                                    .replace(/\|/g, '\\|')
                                    .trim(),
                            ),
                    );
                else if (child.nodeName !== 'TABLE') walk(child);
            }
        };
        walk(node as Element);
        const width = Math.max(0, ...rows.map((row) => row.length));
        const head = rows[0];
        if (!width || !head) return '';
        const firstRow = (node as Element).querySelector('tr');
        const aligns = Array.from(firstRow?.children ?? []).map((cell) => {
            const align =
                cell.getAttribute('align') ??
                /text-align:\s*(\w+)/.exec(cell.getAttribute('style') ?? '')?.[1];
            return align === 'center'
                ? ':---:'
                : align === 'right'
                  ? '---:'
                  : align === 'left'
                    ? ':---'
                    : '---';
        });
        const line = (row: string[]) =>
            `| ${Array.from({ length: width }, (_, i) => row[i] ?? '').join(' | ')} |`;
        return `\n\n${[line(head), line(Array.from({ length: width }, (_, i) => aligns[i] ?? '---')), ...rows.slice(1).map(line)].join('\n')}\n\n`;
    },
});

const unescapeWords = (markdown: string) => markdown.replace(/(\w)\\_(?=\w)/g, '$1_');

export const htmlToMarkdown = (html: string) => unescapeWords(turndown.turndown(html)).trim();

const rendered = (markdown: string) =>
    plain
        .parse(markdown, { async: false })
        .split(/(<pre>[\s\S]*?<\/pre>)/)
        .map((part) => (part.startsWith('<pre>') ? part : part.replace(/\s+/g, ' ')))
        .join('')
        .trim();

const fenceFor = (code: string) =>
    '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((run) => run[0].length + 1)));

const inline = (tokens: Token[] = []): string =>
    tokens
        .map((token) =>
            token.type === 'strong'
                ? `**${inline((token as Tokens.Strong).tokens)}**`
                : token.type === 'em'
                  ? `*${inline((token as Tokens.Em).tokens)}*`
                  : token.raw,
        )
        .join('');

const tidyLines = (text: string) =>
    text
        .split('\n')
        .map((line) => (/ {2,}$/.test(line) ? line.replace(/ {2,}$/, '  ') : line.trimEnd()))
        .join('\n');

const indent = (text: string, by: string, first: string) =>
    text
        .split('\n')
        .map((line, at) => (at ? (line ? by + line : '') : first + line))
        .join('\n');

const cellText = (text: string) => text.trim().replace(/(?<!\\)\|/g, '\\|');

function formatTable(table: Tokens.Table) {
    const rows = [table.header, ...table.rows].map((row) => row.map((cell) => cellText(cell.text)));
    const widths = table.align.map((_, at) =>
        Math.max(3, ...rows.map((row) => [...(row[at] ?? '')].length)),
    );
    const line = (cells: string[]) =>
        `| ${cells.map((cell, at) => cell + ' '.repeat((widths[at] ?? 3) - [...cell].length)).join(' | ')} |`;
    const rule = table.align.map((align, at) => {
        const dashes = '-'.repeat((widths[at] ?? 3) - (align === 'center' ? 2 : align ? 1 : 0));
        return align === 'center'
            ? `:${dashes}:`
            : align === 'left'
              ? `:${dashes}`
              : align === 'right'
                ? `${dashes}:`
                : dashes;
    });
    return [line(rows[0] ?? []), `| ${rule.join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
}

function formatList(list: Tokens.List, bullet: string) {
    const delimiter = /^\s*\d+([.)])/.exec(list.raw)?.[1] ?? '.';
    const start = typeof list.start === 'number' ? list.start : 1;
    return list.items
        .map((item, at) => {
            const marker = list.ordered ? `${start + at}${delimiter}` : bullet;
            const body = item.text ? formatBlocks(item.text) : '';
            return indent(body, ' '.repeat(marker.length + 1), body ? `${marker} ` : marker);
        })
        .join(list.loose ? '\n\n' : '\n');
}

function formatBlock(token: Token, bullet: string): string {
    switch (token.type) {
        case 'heading': {
            const heading = token as Tokens.Heading;
            const text = inline(heading.tokens)
                .replace(/\s*\n\s*/g, ' ')
                .trim();
            return `${'#'.repeat(heading.depth)} ${text.replace(/(\s)(#+)$/, '$1\\$2')}`.trimEnd();
        }
        case 'hr':
            return '---';
        case 'code': {
            const code = token as Tokens.Code;
            const fence = fenceFor(code.text);
            return `${fence}${code.lang ?? ''}\n${code.text ? `${code.text}\n` : ''}${fence}`;
        }
        case 'paragraph':
            return tidyLines(inline((token as Tokens.Paragraph).tokens));
        case 'blockquote': {
            const inner = formatBlocks((token as Tokens.Blockquote).text);
            return inner
                .split('\n')
                .map((line) => (line ? `> ${line}` : '>'))
                .join('\n');
        }
        case 'list':
            return formatList(token as Tokens.List, bullet);
        case 'table':
            return formatTable(token as Tokens.Table);
        default:
            return token.raw.replace(/\n+$/, '');
    }
}

function formatBlocks(text: string) {
    const blocks: string[] = [];
    let lastBullet = '';
    for (const token of plain.lexer(text)) {
        if (token.type === 'space') continue;
        const bullet =
            token.type === 'list' && !(token as Tokens.List).ordered && lastBullet === '-'
                ? '*'
                : '-';
        const kept = token.raw.replace(/^\n+|\n+$/g, '');
        const formatted = formatBlock(token, bullet);
        const safe = rendered(formatted) === rendered(kept) ? formatted : kept;
        blocks.push(safe);
        lastBullet =
            token.type === 'list' && !(token as Tokens.List).ordered
                ? (/^\s*([-*+])/.exec(safe)?.[1] ?? '')
                : '';
    }
    return blocks.join('\n\n');
}

export function formatMarkdown(text: string) {
    const source = text.replace(/\r\n?/g, '\n');
    const formatted = `${formatBlocks(source)}\n`;
    return rendered(formatted) === rendered(source) ? formatted : `${source.trimEnd()}\n`;
}

const inlineText = (tokens: Token[] = []): string =>
    tokens
        .map((token) =>
            'tokens' in token && token.tokens
                ? inlineText(token.tokens)
                : token.type === 'image'
                  ? (token as Tokens.Image).text
                  : token.type === 'html'
                    ? ''
                    : 'text' in token
                      ? String(token.text)
                      : '',
        )
        .join('');

export function headingSlugs() {
    const seen = new Map<string, number>();
    const used = new Set<string>();
    return (title: string) => {
        const base = title
            .toLowerCase()
            .trim()
            .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
            .replace(/ /g, '-');
        let count = seen.get(base) ?? 0;
        let slug = count ? `${base}-${count}` : base;
        while (used.has(slug)) slug = `${base}-${++count}`;
        seen.set(base, count + 1);
        used.add(slug);
        return slug;
    };
}

export type MarkdownHeading = { depth: number; title: string; slug: string; line: number };

export function markdownHeadings(text: string): MarkdownHeading[] {
    const slug = headingSlugs();
    const headings: MarkdownHeading[] = [];
    let line = 0;
    for (const block of plain.lexer(text)) {
        const blank = /^\n*/.exec(block.raw)?.[0].length ?? 0;
        plain.walkTokens([block], (token) => {
            if (token.type !== 'heading') return;
            const title = inlineText((token as Tokens.Heading).tokens).trim();
            if (title)
                headings.push({
                    depth: (token as Tokens.Heading).depth,
                    title,
                    slug: slug(title),
                    line: line + blank,
                });
        });
        line += block.raw.split('\n').length - 1;
    }
    return headings;
}

console.assert(
    markdownHeadings('# One\n\nText\nmore\n\n## Two **bold**\n\nEnd')
        .map(({ title, line }) => `${title}@${line}`)
        .join() === 'One@0,Two bold@5',
    'headings know their line',
);

export function markdownToc(text: string, deepest = 6, numbered = false) {
    const headings = markdownHeadings(text).filter(({ depth }) => depth <= deepest);
    const first = Math.min(6, ...headings.map(({ depth }) => depth));
    const counters: number[] = [];
    const indents = [''];
    let previous = -1;
    return headings
        .map(({ depth, title, slug }) => {
            const level = Math.min(depth - first, previous + 1);
            previous = level;
            counters.length = level + 1;
            counters[level] = (counters[level] ?? 0) + 1;
            const marker = numbered ? `${counters[level]}.` : '-';
            const indent = indents[level] ?? '';
            indents.length = level + 1;
            indents[level + 1] = indent + ' '.repeat(marker.length + 1);
            return `${indent}${marker} [${title.replace(/[\\[\]]/g, '\\$&')}](#${slug})`;
        })
        .join('\n');
}

console.assert(
    markdownToc('# Notes\n\n## More **notes**\n\n## More notes') ===
        '- [Notes](#notes)\n  - [More notes](#more-notes)\n  - [More notes](#more-notes-1)',
    'toc with GitHub anchors',
);
console.assert(
    markdownToc('# A\n## B\n### C\n## D', 2, true) === '1. [A](#a)\n   1. [B](#b)\n   2. [D](#d)',
    'toc stops at the deepest level and numbers each level',
);
console.assert(
    formatMarkdown('Notes\n=====\n#tag\n\n* a\n+ b\n\n- [x] done\n\n__b__ _i_') ===
        '# Notes\n\n#tag\n\n- a\n\n* b\n\n- [x] done\n\n**b** *i*\n',
    'formatter writes one style and never joins or splits lists',
);
console.assert(
    markdownToc('# A\n# A\n# A-1') === '- [A](#a)\n- [A](#a-1)\n- [A-1](#a-1-1)' &&
        markdownToc('#### a\n## b') === '- [a](#a)\n- [b](#b)',
    'toc anchors never repeat and the first entry is never indented',
);
console.assert(
    formatMarkdown('a\n\n---\n\nb') === 'a\n\n---\n\nb\n' &&
        formatMarkdown('* * *') === '---\n' &&
        formatMarkdown('| a | b |\n|:-:|--:|\n| 1 | 2 |') ===
            '| a   | b   |\n| :-: | --: |\n| 1   | 2   |\n' &&
        formatMarkdown('x\n#Not heading') === 'x\n#Not heading\n' &&
        formatMarkdown('<div>\n*html*\n</div>\n\n<!-- note -->') ===
            '<div>\n*html*\n</div>\n\n<!-- note -->\n' &&
        formatMarkdown('1) a\n2) b\n\n1. x\n1. y') === '1) a\n2) b\n\n1. x\n2. y\n' &&
        formatMarkdown('    code\n    * not a list') === '```\ncode\n* not a list\n```\n',
    'formatting keeps rules, table alignment, raw HTML and what is not a heading',
);
console.assert(
    htmlToMarkdown('<p>Use &lt;div&gt; tags</p>') === 'Use \\<div> tags',
    'text that looks like a tag stays text',
);
console.assert(
    renderMarkdown('Some **bold**') === '<p>Some <strong>bold</strong></p>',
    'markdown to html',
);
console.assert(
    markdownLinks('[a](https://x.io/a_(b)) [b](<my file.md>) [c][ref] `[d](e)`\n\n[ref]: /c')
        .map(({ label, url }) => `${label}=${url}`)
        .join() === 'a=https://x.io/a_(b),b=my file.md,c=/c',
    'links with brackets, angle brackets and references; none from code',
);
console.assert(
    markdownLinks('[a](https://x.io) ![p](/i.png "t")')
        .map((link) => `${link.label}|${link.url}|${link.image}|${link.relative}`)
        .join() === 'a|https://x.io|false|false,p|/i.png|true|true',
    'markdown links',
);
