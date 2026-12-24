import { downloadBlob, downloadText, printDocument } from '@/lib/download';
import { markdownPage } from '@/lib/markdown';
import type { PageLayout } from '@/lib/page-layout';
import { plainTextPdf, supportsPlainPdf } from '@/lib/plain-pdf';
import { extensionFor, fileNameFor } from '@/lib/shown-result';

export type DocumentKind = {
    result: string;
    waiting: string;
    html?: boolean;
    takes: 'Markdown' | 'HTML' | 'Text';
};

export const DOCUMENT_KINDS: Record<string, DocumentKind> = {
    'markdown-editor': { result: 'Preview', waiting: 'The preview', html: true, takes: 'Markdown' },
    'markdown-to-html': { result: 'HTML', waiting: 'The HTML', takes: 'Markdown' },
    'html-to-markdown': { result: 'Markdown', waiting: 'The Markdown', takes: 'HTML' },
    'markdown-toc-generator': {
        result: 'Table of contents',
        waiting: 'The table of contents',
        takes: 'Markdown',
    },
    'markdown-formatter': {
        result: 'Formatted',
        waiting: 'The tidied Markdown',
        takes: 'Markdown',
    },
    'text-to-pdf': { result: 'Preview', waiting: 'The page', html: true, takes: 'Text' },
    'markdown-to-pdf': { result: 'Preview', waiting: 'The page', html: true, takes: 'Markdown' },
    'markdown-to-word': {
        result: 'Preview',
        waiting: 'The document',
        html: true,
        takes: 'Markdown',
    },
};

export function saveDocument(
    label: string,
    {
        title,
        typed,
        output,
        kind,
        layout,
    }: {
        title: string;
        typed: string;
        output: string;
        kind: DocumentKind | undefined;
        layout?: PageLayout;
    },
) {
    const page = () => markdownPage(output, { title: layout?.title || title, layout });
    const name = (extension: string) => fileNameFor(title, extension);
    const type = /^print/i.test(label)
        ? 'print'
        : /^pdf\b/i.test(label)
          ? 'pdf'
          : extensionFor(label);
    if (type === 'print') return printDocument(page());
    if (type === 'pdf')
        return supportsPlainPdf(typed) && supportsPlainPdf(layout?.title ?? '')
            ? downloadBlob(
                  name('pdf'),
                  new Blob([plainTextPdf(typed, layout)], { type: 'application/pdf' }),
              )
            : printDocument(page());
    if (type === 'docx')
        return void import('@/lib/markdown-word').then(async ({ markdownWordDocument }) =>
            downloadBlob(name('docx'), await markdownWordDocument(typed)),
        );
    if (type === 'html')
        return downloadText(name('html'), kind?.takes === 'HTML' ? typed : page(), 'text/html');
    if (type === 'md')
        return downloadText(
            name('md'),
            kind?.takes === 'Markdown' ? typed : output,
            'text/markdown',
        );
    return downloadText(name('txt'), kind?.html ? typed : output);
}

export const documentAction = (label: string) =>
    /^print/i.test(label) ? 'Save as PDF' : `Download ${label.replace(/\s*\(.*\)$/, '')}`;

console.assert(
    documentAction('Word (.docx)') === 'Download Word' &&
        documentAction('Print / Save as PDF') === 'Save as PDF',
    'a document download is named for the chat',
);
