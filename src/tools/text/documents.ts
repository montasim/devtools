import { z } from 'zod';

import { escapeHtml, markdownStats, plainTextHtml, renderMarkdown } from '@/lib/markdown';
import { paperName } from '@/lib/page-layout';
import { plainPdfPages, supportsPlainPdf } from '@/lib/plain-pdf';
import { countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const needText = (text: string, what: string) => {
    if (!text.trim())
        throw new ToolError('Nothing to print', `The input is empty. Paste or type ${what}.`);
};

const common = {
    input: 'text' as const,
    output: 'text' as const,
    options: z.object({}),
    effects: 'none' as const,
    runsIn: 'page' as const,
};

const lineCount = (text: string) => text.split(/\r\n?|\n/).length;

const layoutOptions = z.object({
    paper: z
        .preprocess(
            (value) => (typeof value === 'string' ? value.toLowerCase() : value),
            z.enum(['a4', 'letter']),
        )
        .default('a4')
        .describe('The paper size: a4 or letter'),
    font: z
        .enum(['sans', 'serif', 'mono'])
        .default('sans')
        .describe('The typeface: sans, serif or mono'),
    fontSize: z.number().int().min(8).max(24).default(11).describe('The text size in points'),
    margin: z.number().int().min(5).max(50).default(20).describe('The page margins in millimetres'),
    pageNumbers: z.boolean().default(false).describe('Print “1 / 3” at the foot of each page'),
    title: z.string().max(200).default('').describe('A title printed above the text'),
});

const titled = (title: string, html: string) =>
    title.trim() ? `<h1 class="doc-title">${escapeHtml(title.trim())}</h1>\n${html}` : html;

export const textToPdf = defineTool({
    ...common,
    id: 'text-to-pdf',
    description:
        'Lay out plain text as a document, keeping line breaks and spacing: A4 or Letter, sans, serif or mono type, the text size, margins, an optional title and page numbers. The page saves it as a PDF, or prints it with the browser for scripts the PDF font lacks.',
    options: layoutOptions,
    run: (text: string, layout) => {
        needText(text, 'text');
        return titled(layout.title, plainTextHtml(text));
    },
    summary: (_, layout, text) => [
        paperName(layout),
        supportsPlainPdf(text) && supportsPlainPdf(layout.title)
            ? countOf(plainPdfPages(text, layout), 'page')
            : 'prints with the browser',
        countOf(lineCount(text), 'line'),
    ],
    downloads: ['PDF', 'Print / Save as PDF'],
    emailText: (html: string) => html,
    examples: [
        {
            input: 'Dear Ana,\n\nIt ships <Friday>.',
            options: {},
            result: '<div style="white-space: pre-wrap; overflow-wrap: anywhere">Dear Ana,\n\nIt ships &lt;Friday&gt;.</div>',
        },
        {
            input: 'Hello',
            options: { title: 'Letter to Ana', paper: 'letter' },
            result: '<h1 class="doc-title">Letter to Ana</h1>\n<div style="white-space: pre-wrap; overflow-wrap: anywhere">Hello</div>',
        },
    ],
});

const markdownSummary = (text: string) => {
    const tables = text.split('\n').filter((line) => /^\s*\|?\s*:?-{3,}/.test(line)).length;
    const links = (text.match(/\]\([^)]+\)/g) ?? []).length;
    return [
        countOf(markdownStats(text).headings, 'heading'),
        countOf(tables, 'table'),
        countOf(links, 'link'),
    ];
};

export const markdownToPdf = defineTool({
    ...common,
    id: 'markdown-to-pdf',
    description:
        'Render Markdown as a styled document ready to print: A4 or Letter, sans, serif or mono type, the text size, margins, an optional title and page numbers. The page saves it as a PDF with the browser’s print dialog.',
    options: layoutOptions,
    run: (text: string, layout) => {
        needText(text, 'Markdown');
        return titled(layout.title, renderMarkdown(text));
    },
    summary: (_, layout, text) => [
        paperName(layout),
        ...markdownSummary(text),
        'prints with the browser',
    ],
    downloads: ['Print / Save as PDF'],
    emailText: (html: string) => html,
    examples: [
        {
            input: '# Report\n\nRevenue grew **12%**.',
            options: {},
            result: '<h1>Report</h1>\n<p>Revenue grew <strong>12%</strong>.</p>',
        },
    ],
});

export const markdownToWord = defineTool({
    ...common,
    id: 'markdown-to-word',
    description:
        'Turn Markdown into a Word document: headings, lists, tables, links and code keep their shape. The preview shows what the .docx holds.',
    run: (text: string) => {
        needText(text, 'Markdown');
        return renderMarkdown(text);
    },
    summary: (_, __, text) => markdownSummary(text),
    downloads: ['Word (.docx)', 'Print / Save as PDF'],
    emailText: (html: string) => html,
    examples: [
        {
            input: '# Team meeting\n\n- Book the venue',
            options: {},
            result: '<h1>Team meeting</h1>\n<ul>\n<li>Book the venue</li>\n</ul>',
        },
    ],
});

for (const example of textToPdf.examples)
    console.assert(
        textToPdf.run(example.input, layoutOptions.parse(example.options), idleContext()) ===
            example.result,
        'text-to-pdf',
    );
for (const example of markdownToPdf.examples)
    console.assert(
        markdownToPdf.run(example.input, layoutOptions.parse(example.options), idleContext()) ===
            example.result,
        'markdown-to-pdf',
    );
for (const example of markdownToWord.examples)
    console.assert(markdownToWord.run(example.input, {}, idleContext()) === example.result, 'word');
console.assert(
    markdownSummary('# T\n\n| a |\n| --- |\n| 1 |\n\n[x](https://e.org)').join(' · ') ===
        '1 heading · 1 table · 1 link',
    'markdown document summary',
);
