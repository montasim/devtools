import GithubSlugger from 'github-slugger';
import { Marked, type Tokens } from 'marked';
import { defaultTreeAdapter as tree, parseFragment, type DefaultTreeAdapterTypes } from 'parse5';
import { remark } from 'remark';
import remarkGfm from 'remark-gfm';
import TurndownService from 'turndown';

import { renderMarkdown } from './markdown';
import { escapeHtml } from './types';

const tags = new Set(
    'a b blockquote br caption code dd del details div dl dt em h1 h2 h3 h4 h5 h6 hr i img input kbd li ol p pre s samp small span strong sub summary sup table tbody td th thead tr ul'.split(
        ' ',
    ),
);
const discard = new Set([
    'script',
    'style',
    'iframe',
    'object',
    'template',
    'noscript',
    'textarea',
]);
const voidTags = new Set(['br', 'hr', 'img', 'input']);

function safeUrl(value: string, image: boolean) {
    if (/[\p{Cc}\s\\]/u.test(value) || value.startsWith('//')) return false;
    const scheme = /^[^/?#]*:/.exec(value)?.[0]?.toLowerCase();
    return (
        !scheme ||
        ['https:', 'http:'].includes(scheme) ||
        (!image && ['mailto:', 'tel:'].includes(scheme))
    );
}

/** An inert HTML fragment restricted to common document markup. */
export function sanitizeDocumentHtml(html: string): string {
    function serialize(node: DefaultTreeAdapterTypes.ChildNode, depth: number): string {
        if (depth > 150) throw new Error('HTML is nested more than 150 levels.');
        if (tree.isTextNode(node)) return escapeHtml(node.value);
        if (!tree.isElementNode(node) || node.namespaceURI !== 'http://www.w3.org/1999/xhtml')
            return '';
        const tag = node.tagName;
        if (discard.has(tag)) return '';
        if (tag === 'input') {
            if (!node.attrs.some(({ name, value }) => name === 'type' && value === 'checkbox'))
                return '';
            return node.attrs.some(({ name }) => name === 'checked')
                ? '<input type="checkbox" disabled checked>'
                : '<input type="checkbox" disabled>';
        }
        const attrs = node.attrs
            .flatMap(({ name, value, namespace }) => {
                if (namespace) return [];
                const allowed =
                    (tag === 'a' && name === 'href' && safeUrl(value, false)) ||
                    (tag === 'img' && name === 'src' && safeUrl(value, true)) ||
                    (tag === 'img' && name === 'alt') ||
                    (tag === 'ol' && name === 'start' && /^-?\d+$/.test(value)) ||
                    ((tag === 'th' || tag === 'td') &&
                        name === 'align' &&
                        /^(left|right|center)$/.test(value)) ||
                    (tag === 'code' && name === 'class' && /^language-[\w+-]+$/.test(value)) ||
                    name === 'title';
                return allowed ? [' ' + name + '="' + escapeHtml(value) + '"'] : [];
            })
            .join('');
        const body = node.childNodes.map((child) => serialize(child, depth + 1)).join('');
        if (!tags.has(tag)) return body;
        const start = '<' + tag + attrs + '>';
        return voidTags.has(tag) ? start : start + body + '</' + tag + '>';
    }
    return parseFragment(html)
        .childNodes.map((node) => serialize(node, 0))
        .join('');
}

export const safeMarkdownHtml = (text: string) => sanitizeDocumentHtml(renderMarkdown(text));

const turndown = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
});
turndown.addRule('strikethrough', {
    filter: ['del', 's'],
    replacement: (content) => '~~' + content + '~~',
});
// Tables become GFM tables; the first row is the header. Cells keep inline Markdown on one line.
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
        if (!width) return '';
        const line = (row: string[]) =>
            '| ' + Array.from({ length: width }, (_, i) => row[i] ?? '').join(' | ') + ' |';
        return (
            '\n\n' +
            [line(rows[0]), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n') +
            '\n\n'
        );
    },
});
export const htmlToMarkdown = (html: string) => turndown.turndown(sanitizeDocumentHtml(html));

const lexer = new Marked({ gfm: true });
const formatter = remark().use(remarkGfm).data('settings', { bullet: '-', emphasis: '*' });
export const formatMarkdown = (text: string) => String(formatter.processSync(text));

export function markdownToc(text: string) {
    const headings: { depth: number; title: string; slug: string }[] = [];
    const slugger = new GithubSlugger();
    lexer.walkTokens(lexer.lexer(text), (token) => {
        if (token.type !== 'heading') return;
        const heading = token as Tokens.Heading;
        const plainText = parseFragment(lexer.Parser.parseInline(heading.tokens));
        const read = (node: DefaultTreeAdapterTypes.ChildNode, depth = 0): string => {
            if (depth > 150) throw new Error('Heading markup is nested more than 150 levels.');
            if (tree.isTextNode(node)) return node.value;
            if (!tree.isElementNode(node)) return '';
            if (node.tagName === 'img')
                return node.attrs.find(({ name }) => name === 'alt')?.value ?? '';
            return node.childNodes.map((child) => read(child, depth + 1)).join('');
        };
        const title = plainText.childNodes
            .map((node) => read(node))
            .join('')
            .trim();
        if (title) headings.push({ depth: heading.depth, title, slug: slugger.slug(title) });
    });
    if (!headings.length) return '';
    const firstDepth = headings.reduce((min, { depth }) => Math.min(min, depth), 6);
    return headings
        .map(({ depth, title, slug }) => {
            const escaped = title.replace(/[\\[\]]/g, '\\$&');
            return '  '.repeat(depth - firstDepth) + '- [' + escaped + '](#' + slug + ')';
        })
        .join('\n');
}

export function markdownLinks(text: string) {
    const rows: { Type: string; Label: string; URL: string }[] = [];
    const tokens = lexer.lexer(text);
    lexer.walkTokens(tokens, (token) => {
        if (token.type !== 'link' && token.type !== 'image') return;
        const link = token as Tokens.Link | Tokens.Image;
        rows.push({
            Type: link.type === 'image' ? 'Image' : 'Link',
            Label: link.text,
            URL: link.href,
        });
    });
    for (const [label, link] of Object.entries(tokens.links)) {
        rows.push({ Type: 'Reference', Label: label, URL: link.href });
    }
    return rows;
}
