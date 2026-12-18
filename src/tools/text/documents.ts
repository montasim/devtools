import { z } from 'zod';

import { markdownStats, plainTextHtml, renderMarkdown } from '@/lib/markdown';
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

export const textToPdf = defineTool({
    ...common,
    id: 'text-to-pdf',
    description:
        'Lay out plain text as an A4 document, keeping line breaks and spacing. The page saves it as a PDF, or prints it with the browser for scripts the PDF font lacks.',
    run: (text: string) => {
        needText(text, 'text');
        return plainTextHtml(text);
    },
    summary: (_, __, text) => [
        'A4',
        supportsPlainPdf(text) ? countOf(plainPdfPages(text), 'page') : 'prints with the browser',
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
        'Render Markdown as a styled document ready to print. The page saves it as a PDF with the browser’s print dialog.',
    run: (text: string) => {
        needText(text, 'Markdown');
        return renderMarkdown(text);
    },
    summary: (_, __, text) => ['A4', ...markdownSummary(text), 'prints with the browser'],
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

for (const tool of [textToPdf, markdownToPdf, markdownToWord])
    for (const example of tool.examples)
        console.assert(tool.run(example.input, {}, idleContext()) === example.result, tool.id);
console.assert(
    markdownSummary('# T\n\n| a |\n| --- |\n| 1 |\n\n[x](https://e.org)').join(' · ') ===
        '1 heading · 1 table · 1 link',
    'markdown document summary',
);
