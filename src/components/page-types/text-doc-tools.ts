export type TextDocTool = {
    file: string;
    source?: string[];
    output?: string[];
    preview?: boolean;
    page?: string[];
    sourcePage?: string[];
    status: string;
    downloads: string[];
    warning?: { title: string; detail: string };
};

export const TEXT_DOC_TOOLS: Record<string, TextDocTool> = {
    'markdown-editor': {
        file: 'trip.md',
        source: [
            '# Trip checklist',
            '',
            'Pack light and **check the weather** first.',
            '',
            '## Before you go',
            '- Passport and tickets',
            '- Charger and adapter',
            '',
            '## On the day',
            'Leave by *7:30* to beat the traffic.',
        ],
        page: [
            '# Trip checklist',
            'Pack light and check the weather first.',
            '## Before you go',
            '- Passport and tickets',
            '- Charger and adapter',
            '## On the day',
            'Leave by 7:30 to beat the traffic.',
        ],
        status: '28 words · 1 list',
        downloads: ['Markdown', 'HTML'],
    },
    'markdown-to-html': {
        file: 'notes.md',
        output: [
            '<h1>Release notes</h1>',
            '<h2>Fixed</h2>',
            '<ul>',
            '  <li>Blur now works on <strong>iPhone</strong></li>',
            '  <li>Faster PDF merge</li>',
            '</ul>',
            '<p>See <a href="https://example.com">docs</a>.</p>',
        ],
        status: '7 HTML lines · 1 link',
        downloads: ['HTML'],
        preview: true,
    },
    'html-to-markdown': {
        file: 'page.html',
        source: [
            '<h1>Pricing</h1>',
            '<p>Plans start at <b>€9</b> a month.</p>',
            '<ul><li>Free trial</li><li>Cancel any time</li></ul>',
        ],
        output: [
            '# Pricing',
            '',
            'Plans start at **€9** a month.',
            '',
            '- Free trial',
            '- Cancel any time',
        ],
        status: '3 elements converted',
        downloads: ['Markdown'],
    },
    'markdown-toc-generator': {
        file: 'guide.md',
        source: ['# Guide', '## Install', '## Configure', '### Environment', '## Deploy'],
        output: [
            '- [Install](#install)',
            '- [Configure](#configure)',
            '  - [Environment](#environment)',
            '- [Deploy](#deploy)',
        ],
        status: '4 headings · 2 levels',
        downloads: ['Markdown'],
    },
    'markdown-formatter': {
        file: 'meeting.md',
        source: [
            '#Meeting notes',
            '* Agenda   approved',
            '+ Budget due __Monday__',
            'Next:[minutes]( https://example.org/minutes )',
        ],
        output: [
            '# Meeting notes',
            '',
            '- Agenda approved',
            '- Budget due **Monday**',
            '',
            'Next: [minutes](https://example.org/minutes)',
        ],
        status: '4 lines fixed · 2 blank lines added',
        downloads: ['Markdown'],
    },
    'text-to-pdf': {
        file: 'letter.txt',
        source: ['Dear Ana,', '', 'Thank you for your order.', 'It ships on Friday.', '', 'Sam'],
        page: ['Dear Ana,', 'Thank you for your order.', 'It ships on Friday.', 'Sam'],
        status: 'A4 · 1 page · 6 lines',
        downloads: ['PDF', 'Print / Save as PDF'],
        warning: {
            title: 'Characters the PDF font lacks',
            detail: 'Some characters need a system font. Use Print / Save as PDF for this text.',
        },
    },
    'markdown-to-pdf': {
        file: 'report.md',
        source: [
            '# Quarterly report',
            '',
            '## Summary',
            'Revenue grew **12%** on last quarter.',
            '',
            '## Next steps',
            '- Hire two engineers',
            '- Open the EU store',
        ],
        page: [
            '# Quarterly report',
            '## Summary',
            'Revenue grew 12% on last quarter.',
            '## Next steps',
            '- Hire two engineers',
            '- Open the EU store',
        ],
        status: 'A4 · 1 page · prints with the browser',
        downloads: ['Print / Save as PDF'],
    },
    'markdown-to-word': {
        file: 'minutes.md',
        source: [
            '# Team meeting',
            '',
            '| Owner | Action |',
            '| --- | --- |',
            '| Ana | Book the venue |',
            '',
            'Next meeting: [calendar](https://example.com/cal)',
        ],
        page: ['# Team meeting', '- Ana: Book the venue', 'Next meeting: calendar (link kept)'],
        status: '1 heading · 1 table · 1 link',
        downloads: ['Word (.docx)', 'Print / Save as PDF'],
    },
    'word-to-markdown': {
        file: 'proposal.docx',
        sourcePage: [
            '# Website proposal',
            '## Scope',
            'A new site with a shop and a blog.',
            '- Six page templates',
            '- Product search',
        ],
        output: [
            '# Website proposal',
            '',
            '## Scope',
            '',
            'A new site with a shop and a blog.',
            '',
            '- Six page templates',
            '- Product search',
        ],
        status: '2 headings · 1 list · proposal.md',
        downloads: ['Markdown'],
        warning: {
            title: 'Comments and tracked changes',
            detail: 'They are left out of the Markdown.',
        },
    },
    'latex-editor': {
        file: 'paper.tex',
        source: [
            '\\documentclass{article}',
            '\\begin{document}',
            '\\section{Results}',
            'The mean is $\\bar{x} = 15.2$.',
            '\\end{document}',
        ],
        page: ['## 1 Results', 'The mean is x̄ = 15.2.'],
        status: 'Compiled · 1 page · 0 warnings',
        downloads: ['PDF', 'ZIP'],
    },
};

export const LATEX_PROJECTS: Record<string, Pick<TextDocTool, 'file' | 'source' | 'page'>> = {
    Thesis: {
        file: 'thesis.tex',
        source: [
            '\\documentclass{report}',
            '\\begin{document}',
            '\\chapter{Introduction}',
            'Cities lose heat at night more slowly than fields.',
            '\\end{document}',
        ],
        page: [
            '# Chapter 1',
            '## Introduction',
            'Cities lose heat at night more slowly than fields.',
        ],
    },
    'Cover letter': {
        file: 'cover-letter.tex',
        source: [
            '\\documentclass{letter}',
            '\\begin{document}',
            '\\begin{letter}{Hiring team}',
            '\\opening{Dear hiring team,}',
            'I would like to apply for the data analyst role.',
            '\\end{letter}',
            '\\end{document}',
        ],
        page: ['Dear hiring team,', 'I would like to apply for the data analyst role.'],
    },
};

type Setting = (key: string) => string | number | boolean | undefined;

export function latexDocument(tool: TextDocTool, setting: Setting): TextDocTool {
    const project = LATEX_PROJECTS[String(setting('project'))];
    const open = { ...tool, ...project };
    const name = String(setting('name') ?? '').trim() || open.file.replace(/\.tex$/, '');
    const engine = String(setting('engine') ?? 'pdfLaTeX');
    return {
        ...open,
        status: `Compiled with ${engine} · 1 page · 0 warnings · ${name}.pdf`,
    };
}

export function outlineOf(tool: TextDocTool) {
    const lines = tool.page ?? tool.sourcePage ?? tool.source ?? [];
    return lines
        .map(
            (line) =>
                /^#{1,3} (.+)$/.exec(line)?.[1] ?? /\\(?:section|chapter)\{(.+)\}/.exec(line)?.[1],
        )
        .filter((heading): heading is string => Boolean(heading));
}

console.assert(
    latexDocument(TEXT_DOC_TOOLS['latex-editor'] as TextDocTool, (key) =>
        key === 'project' ? 'Thesis' : key === 'engine' ? 'XeLaTeX' : undefined,
    ).status === 'Compiled with XeLaTeX · 1 page · 0 warnings · thesis.pdf',
    'latex project and engine',
);
console.assert(
    outlineOf({
        file: '',
        status: '',
        downloads: [],
        source: ['# A', 'x', '\\section{B}'],
    }).join() === 'A,B',
    'outline',
);
