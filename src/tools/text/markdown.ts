import { z } from 'zod';

import {
    formatMarkdown,
    htmlToMarkdown,
    markdownHeadings,
    markdownStats,
    markdownToc,
    renderMarkdown,
} from '@/lib/markdown';
import { countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const NOTES = '# Notes\n\nSome **bold** text and a [link](https://example.com).\n\n- one\n- two';
const NOTES_HTML =
    '<h1>Notes</h1>\n<p>Some <strong>bold</strong> text and a <a href="https://example.com">link</a>.</p>\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>';

const needText = (text: string, what = 'Markdown') => {
    if (!text.trim())
        throw new ToolError('Nothing to convert', `The input is empty. Paste or type ${what}.`);
};

const statsLine = (text: string) => {
    const stats = markdownStats(text);
    return [
        countOf(stats.words, 'word'),
        countOf(stats.headings, 'heading'),
        `${stats.minutes} min read`,
    ];
};

const common = {
    input: 'text' as const,
    output: 'text' as const,
    options: z.object({}),
    emailText: (result: string) => result,
    effects: 'none' as const,
    runsIn: 'page' as const,
};

export const markdownEditor = defineTool({
    ...common,
    id: 'markdown-editor',
    description:
        'Render Markdown (GitHub style, line breaks kept) to the HTML the preview draws, with word, heading and reading-time counts.',
    run: (text: string) => {
        needText(text);
        return renderMarkdown(text);
    },
    summary: (_, __, text) => statsLine(text),
    downloads: ['Markdown', 'HTML'],
    api: { group: 'markdown', slug: 'preview' },
    examples: [{ input: NOTES, options: {}, result: NOTES_HTML }],
});

export const markdownToHtml = defineTool({
    ...common,
    id: 'markdown-to-html',
    description:
        'Convert Markdown (GitHub style, line breaks kept) to HTML, ready to paste into a page.',
    run: (text: string) => {
        needText(text);
        return renderMarkdown(text);
    },
    summary: (html) => [
        countOf(html.split('\n').length, 'HTML line'),
        countOf((html.match(/<a /g) ?? []).length, 'link'),
    ],
    downloads: ['HTML'],
    api: { group: 'markdown', slug: 'to-html' },
    examples: [{ input: NOTES, options: {}, result: NOTES_HTML }],
});

export const htmlToMarkdownTool = defineTool({
    ...common,
    id: 'html-to-markdown',
    description:
        'Convert HTML to Markdown: headings, emphasis, links, lists, tables and code blocks. Scripts, styles and frames are dropped.',
    run: (html: string) => {
        needText(html, 'HTML');
        const markdown = htmlToMarkdown(html);
        if (!markdown)
            throw new ToolError('No text found', 'The HTML has no visible text to convert.');
        return markdown;
    },
    summary: (markdown) => [countOf(markdown.split('\n').filter(Boolean).length, 'Markdown line')],
    downloads: ['Markdown'],
    api: { group: 'markdown', slug: 'from-html' },
    examples: [
        {
            input: '<h1>Notes</h1><p>A <strong>bold</strong> line.</p>',
            options: {},
            result: '# Notes\n\nA **bold** line.',
        },
    ],
});

export const markdownFormatter = defineTool({
    ...common,
    id: 'markdown-formatter',
    description:
        'Tidy Markdown into one style: # headings, - bullets, ** for bold, * for italics, fenced code and one blank line between blocks.',
    run: (text: string) => {
        needText(text);
        return formatMarkdown(text);
    },
    summary: (formatted, _, text) => {
        const counts = new Map<string, number>();
        for (const line of text.replace(/\r\n?/g, '\n').trimEnd().split('\n'))
            counts.set(line, (counts.get(line) ?? 0) + 1);
        let added = 0;
        for (const line of formatted.trimEnd().split('\n')) {
            const left = counts.get(line) ?? 0;
            if (left) counts.set(line, left - 1);
            else added++;
        }
        const removed = [...counts.values()].reduce((sum, left) => sum + left, 0);
        const changed = Math.max(added, removed);
        return [changed ? `${countOf(changed, 'line')} changed` : 'Already tidy'];
    },
    downloads: ['Markdown'],
    api: { group: 'markdown', slug: 'format' },
    examples: [{ input: 'Notes\n=====\n\n* apples', options: {}, result: '# Notes\n\n- apples\n' }],
});

export const markdownTocGenerator = defineTool({
    ...common,
    id: 'markdown-toc-generator',
    description:
        'Make a Markdown table of contents from the headings, nested by level, with GitHub-style anchors. Choose the deepest heading level to include, and bullets or numbers.',
    options: z.object({
        deepest: z
            .number()
            .int()
            .min(1)
            .max(6)
            .default(6)
            .describe('The deepest heading level to include, from 1 (# only) to 6'),
        numbered: z.boolean().default(false).describe('Number the entries instead of bullets'),
    }),
    run: (text: string, options) => {
        needText(text);
        const toc = markdownToc(text, options.deepest, options.numbered);
        if (!toc)
            throw new ToolError(
                'No headings found',
                markdownHeadings(text).length
                    ? `Every heading is deeper than level ${options.deepest}. Raise Deepest level.`
                    : 'Start lines with # for headings, for example “## Install”.',
            );
        return toc;
    },
    summary: (_, options, text) => {
        const headings = markdownHeadings(text).filter(({ depth }) => depth <= options.deepest);
        return [
            countOf(headings.length, 'heading'),
            countOf(new Set(headings.map(({ depth }) => depth)).size, 'level'),
        ];
    },
    downloads: ['Markdown'],
    api: { group: 'markdown', slug: 'toc' },
    examples: [
        {
            input: '# Notes\n\n## More notes',
            options: {},
            result: '- [Notes](#notes)\n  - [More notes](#more-notes)',
        },
        {
            input: '# Guide\n\n## Install\n\n### Windows\n\n## Use',
            options: { deepest: 2, numbered: true },
            result: '1. [Guide](#guide)\n   1. [Install](#install)\n   2. [Use](#use)',
        },
    ],
});

for (const tool of [
    markdownEditor,
    markdownToHtml,
    htmlToMarkdownTool,
    markdownFormatter,
    markdownTocGenerator,
])
    for (const example of tool.examples)
        console.assert(
            tool.run(example.input, tool.options.parse(example.options) as never, idleContext()) ===
                example.result,
            `${tool.id} example`,
        );
