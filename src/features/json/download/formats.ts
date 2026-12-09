import {
    BrowserIcon,
    CodeIcon,
    Doc01Icon,
    Download01Icon,
    File01Icon,
    GitCompareIcon,
    Image01Icon,
    ImageCompositionIcon,
    LeftToRightListBulletIcon,
    Note01Icon,
    Pdf01Icon,
    Table02Icon,
    TableIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { fileBase, fileExt } from '@/lib/download';
import { makePlainPdf, supportsPlainPdf } from '@/features/pdf/plain-text-pdf';

import {
    formatJson,
    type Json,
    type Language,
    markdownPage,
    toJsonPatch,
    toTable,
    unifiedDiff,
    unifiedTextDiff,
} from '../engine';
import type { TaskResult } from '../tasks/run-task';
import { codePage, compareReportPage } from './documents';
import { codeSvg, diffSvg, svgToPng } from './images';
import { markdownWordDocument, spreadsheet, wordDocument } from './office';

export type FormatGroup = 'Data' | 'Documents' | 'Images';

export interface DownloadFormat {
    id: string;
    group: FormatGroup;
    label: string;
    /** Shown as a tooltip (menus show names only). */
    hint: string;
    icon: IconSvgElement;
    file: string;
    isDefault?: boolean;
    /** Produce the file. PDF instead returns HTML to print (the print dialog names the file). */
    build?: () => Promise<{ data: string | Blob; mime: string }>;
    print?: () => string;
}

const LANG: Partial<Record<string, string>> = {
    json: 'json',
    ts: 'ts',
    yaml: 'yaml',
    toml: 'toml',
    graphql: 'graphql',
    csv: 'csv',
    xml: 'xml',
};
const mdCell = (v: unknown) =>
    String(v ?? '')
        .replace(/\|/g, '\\|')
        .replace(/\n/g, ' ');
const text = (data: string, mime: string) => async () => ({ data, mime });

/** A list of flat-ish records → rows (one level of nesting flattened), or null. */
function records(v: Json | undefined) {
    if (
        !Array.isArray(v) ||
        !v.length ||
        !v.every((x) => x && typeof x === 'object' && !Array.isArray(x))
    )
        return null;
    try {
        return toTable(v);
    } catch {
        return null;
    }
}

/**
 * Only the formats that make sense for this result. Grouped Data · Documents · Images;
 * the first is the task's own format (what the plain Download button saves).
 */
export function formatsFor(
    result: TaskResult,
    ctx: { taskLabel: string; value?: Json; inputKindJson: boolean },
): DownloadFormat[] {
    const { filename, copy, view } = result;
    const e = fileExt(filename);
    const base = fileBase(filename);
    const content = copy ?? '';
    const list: DownloadFormat[] = [];
    const isCompare = view.kind === 'compare';
    if (result.printHtml !== undefined) {
        const fragment = result.printHtml;
        const direct = result.plainPdf && supportsPlainPdf(content);
        const print: DownloadFormat = {
            id: 'print-pdf',
            group: 'Documents',
            label: 'Print / Save as PDF',
            hint: 'Open your browser’s print dialog',
            icon: Pdf01Icon,
            file: filename,
            isDefault: !direct,
            print: () => markdownPage(fragment, { title: base }),
        };
        if (result.wordMarkdown !== undefined) {
            const markdown = result.wordMarkdown;
            return [
                {
                    id: 'docx',
                    group: 'Documents',
                    label: 'Word document',
                    hint: 'Headings, lists, tables and links as a .docx',
                    icon: Doc01Icon,
                    file: filename,
                    isDefault: true,
                    build: async () => ({
                        data: await markdownWordDocument(markdown),
                        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    }),
                },
                { ...print, file: base + '.pdf', isDefault: false },
            ];
        }
        if (!direct) return [print];
        return [
            {
                id: 'pdf',
                group: 'Documents',
                label: 'PDF file',
                hint: 'Download a paginated PDF',
                icon: Pdf01Icon,
                file: filename,
                isDefault: true,
                build: async () => ({ data: await makePlainPdf(content), mime: 'application/pdf' }),
            },
            print,
        ];
    }
    // XML and YAML results (their Tree view copies XML / YAML) are drawn as XML in pages, images and Word
    const language: Language =
        view.kind === 'code'
            ? view.language
            : isCompare
              ? 'text'
              : e === 'xml' || e === 'yaml' || e === 'csv' || e === 'html'
                ? e
                : 'json';

    // Base64 → file saves the file itself
    if (result.file) {
        const { dataUrl, mime } = result.file;
        return [
            {
                id: 'main',
                group: 'Data',
                label: `${e.toUpperCase()} file`,
                hint: 'The file inside the Base64',
                icon: File01Icon,
                file: filename,
                isDefault: true,
                build: async () => ({ data: await (await fetch(dataUrl)).blob(), mime }),
            },
        ];
    }
    // Style lists, characters, emoji and file facts: the text is all there is to save
    const textOnly = view.kind === 'cards' || view.kind === 'unicode' || view.kind === 'media';

    list.push({
        id: 'main',
        group: 'Data',
        label: isCompare ? 'Text report' : `${e.toUpperCase()} file`,
        hint: isCompare ? 'Every difference, one per line' : 'The result as shown',
        icon: Download01Icon,
        file: filename,
        isDefault: true,
        // A Markdown preview downloads as a whole page (styles included), not just the fragment
        build:
            view.kind === 'html-preview'
                ? text(markdownPage(view.html, { title: base }), 'text/html')
                : text(content, result.mime),
    });
    if (view.kind === 'sql-diagram') {
        list.push(
            {
                id: 'svg',
                group: 'Images',
                label: 'SVG diagram',
                hint: 'Vector image of the schema',
                icon: Image01Icon,
                file: 'schema.svg',
                build: text(view.svg, 'image/svg+xml'),
            },
            {
                id: 'png',
                group: 'Images',
                label: 'PNG diagram',
                hint: 'Raster image of the schema',
                icon: Image01Icon,
                file: 'schema.png',
                build: async () => ({ data: await svgToPng(view.svg, 8192), mime: 'image/png' }),
            },
        );
        return list;
    }
    if (textOnly) return list;

    if (view.kind === 'compare') {
        // Line compares (SQL, Markdown) diff the texts themselves; JSON Patch only fits data
        const lineCompare = !!view.lines;
        list.push({
            id: 'diff',
            group: 'Data',
            label: 'Unified diff',
            hint: 'Line-by-line changes Git and code review tools read',
            icon: GitCompareIcon,
            file: 'changes.diff',
            build: async () => {
                const d = lineCompare
                    ? unifiedTextDiff(String(view.a), String(view.b))
                    : unifiedDiff(view.a, view.b);
                if (d == null) throw new Error('These versions are too large to diff here');
                return { data: d, mime: 'text/x-diff' };
            },
        });
        if (!lineCompare)
            list.push({
                id: 'patch',
                group: 'Data',
                label: 'JSON Patch',
                hint: 'Machine-readable list of changes (RFC 6902)',
                icon: CodeIcon,
                file: 'changes.patch.json',
                build: text(
                    JSON.stringify(toJsonPatch(view.changes), null, 2),
                    'application/json-patch+json',
                ),
            });
        list.push({
            id: 'md',
            group: 'Documents',
            label: 'Markdown table',
            hint: 'Paste into a ticket, pull request or README',
            icon: Note01Icon,
            file: 'differences.md',
            build: text(
                `| Change | Path | Before | After |\n|---|---|---|---|\n${view.changes.map((c) => `| ${c.kind} | \`${mdCell(c.path)}\` | ${c.kind === 'added' ? '' : `\`${mdCell(JSON.stringify(c.from))}\``} | ${c.kind === 'removed' ? '' : `\`${mdCell(JSON.stringify(c.to))}\``} |`).join('\n')}\n`,
                'text/markdown',
            ),
        });
        list.push({
            id: 'html',
            group: 'Documents',
            label: 'HTML report',
            hint: 'A coloured page of the differences — opens in any browser',
            icon: BrowserIcon,
            file: 'compare-report.html',
            build: async () => ({ data: compareReportPage(view.changes), mime: 'text/html' }),
        });
        list.push({
            id: 'pdf',
            group: 'Documents',
            label: 'PDF',
            hint: 'Prints the report — choose “Save as PDF”',
            icon: Pdf01Icon,
            file: 'compare-report.pdf',
            print: () => compareReportPage(view.changes),
        });
        list.push({
            id: 'docx',
            group: 'Documents',
            label: 'Word document',
            hint: 'The differences as a list, for review notes',
            icon: Doc01Icon,
            file: 'compare-report.docx',
            build: async () => ({
                data: await wordDocument({
                    title: 'Compare report',
                    meta: `${view.changes.length} differences · made with DevTools`,
                    changes: view.changes,
                }),
                mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            }),
        });
        list.push({
            id: 'png',
            group: 'Images',
            label: 'PNG image',
            hint: 'A picture of the differences, for slides, tickets and posts',
            icon: Image01Icon,
            file: 'differences.png',
            build: async () => ({
                data: await svgToPng(diffSvg(view.changes, 'differences')),
                mime: 'image/png',
            }),
        });
        list.push({
            id: 'svg',
            group: 'Images',
            label: 'SVG image',
            hint: 'Sharp at any size, editable in design tools',
            icon: ImageCompositionIcon,
            file: 'differences.svg',
            build: async () => ({
                data: diffSvg(view.changes, 'differences'),
                mime: 'image/svg+xml',
            }),
        });
        return list;
    }

    if (ctx.inputKindJson && Array.isArray(ctx.value) && ctx.value.length) {
        const arr = ctx.value;
        list.push({
            id: 'jsonl',
            group: 'Data',
            label: 'JSON Lines',
            hint: `${arr.length} items, one per line · for data and logging pipelines`,
            icon: LeftToRightListBulletIcon,
            file: `${base}.jsonl`,
            build: text(
                `${arr.map((x) => JSON.stringify(x)).join('\n')}\n`,
                'application/x-ndjson',
            ),
        });
    }
    const table =
        view.kind === 'table'
            ? { cols: view.cols, rows: view.rows }
            : ctx.inputKindJson
              ? records(ctx.value)
              : null;
    if (table) {
        list.push({
            id: 'xlsx',
            group: 'Data',
            label: 'Excel spreadsheet',
            hint: `${table.rows.length} rows · opens in Excel, Sheets or Numbers`,
            icon: Table02Icon,
            file: `${base}.xlsx`,
            build: async () => ({
                data: await spreadsheet(table.cols, table.rows),
                mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            }),
        });
        list.push({
            id: 'tsv',
            group: 'Data',
            label: 'Tab-separated (TSV)',
            hint: 'Pastes cleanly into any spreadsheet',
            icon: TableIcon,
            file: `${base}.tsv`,
            build: text(
                `${[table.cols.join('\t'), ...table.rows.map((r) => table.cols.map((c) => String(r[c] ?? '').replace(/[\t\n]/g, ' ')).join('\t'))].join('\n')}\n`,
                'text/tab-separated-values',
            ),
        });
    }
    if (e !== 'txt')
        list.push({
            id: 'txt',
            group: 'Data',
            label: 'Plain text',
            hint: 'For tools that only accept .txt',
            icon: File01Icon,
            file: `${base}.txt`,
            build: text(content, 'text/plain'),
        });

    const codeText =
        view.kind === 'tree' && e !== 'xml' && e !== 'yaml' ? formatJson(view.value, 2) : content;
    list.push({
        id: 'md',
        group: 'Documents',
        label: 'Markdown',
        hint: 'In a code block, for READMEs, tickets and PRs',
        icon: Note01Icon,
        file: `${base}.md`,
        build: text(`\`\`\`${LANG[e] ?? ''}\n${content}\n\`\`\`\n`, 'text/markdown'),
    });
    list.push({
        id: 'html',
        group: 'Documents',
        label: 'HTML page',
        hint: 'The coloured result as a standalone page',
        icon: BrowserIcon,
        file: `${base}.html`,
        build: async () => ({
            data: codePage(codeText, language, ctx.taskLabel, filename),
            mime: 'text/html',
        }),
    });
    list.push({
        id: 'pdf',
        group: 'Documents',
        label: 'PDF',
        hint: 'Prints the coloured result — choose “Save as PDF”',
        icon: Pdf01Icon,
        file: `${base}.pdf`,
        print: () => codePage(codeText, language, ctx.taskLabel, filename),
    });
    list.push({
        id: 'docx',
        group: 'Documents',
        label: 'Word document',
        hint: 'The coloured result in a .docx',
        icon: Doc01Icon,
        file: `${base}.docx`,
        build: async () => ({
            data: await wordDocument({
                title: `${ctx.taskLabel} result`,
                meta: `${filename} · made with DevTools`,
                code: { text: codeText, language },
            }),
            mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
    });
    list.push({
        id: 'png',
        group: 'Images',
        label: 'PNG image',
        hint: 'A picture of the coloured code, for slides and posts',
        icon: Image01Icon,
        file: `${base}.png`,
        build: async () => ({
            data: await svgToPng(codeSvg(codeText, language, filename)),
            mime: 'image/png',
        }),
    });
    list.push({
        id: 'svg',
        group: 'Images',
        label: 'SVG image',
        hint: 'Sharp at any size, editable in design tools',
        icon: ImageCompositionIcon,
        file: `${base}.svg`,
        build: async () => ({ data: codeSvg(codeText, language, filename), mime: 'image/svg+xml' }),
    });

    const ORDER: FormatGroup[] = ['Data', 'Documents', 'Images'];
    return list.sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
}
