import { z } from 'zod';
import {
    documentSchema,
    documentText,
    summarizeDocument,
    type DocumentInput,
} from '@/features/business/document';
import {
    documentHtml,
    type DocumentLayout,
    documentPdf,
    PAPERS,
    supportsBusinessPdf,
    TEMPLATES,
} from '@/features/business/document-format';
import { DOCUMENT_KINDS, documentSpec, documentTask } from '@/features/business/specs';
import type { Endpoint } from './endpoint';
import { carrying, dataOf } from './generators-endpoints';

type DocumentOutput = { number: string; items: number; total: string; pdf: boolean };
type DownloadFiles = { result: DocumentOutput; html: string; pdf?: Uint8Array<ArrayBuffer> };
const example: DocumentInput = {
    number: '1001',
    from: 'Example Studio',
    to: 'Example Company',
    date: '2026-01-12',
    items: [{ description: 'Consulting', quantity: 2, rate: 25 }],
};

export const BUSINESS_ENDPOINTS = DOCUMENT_KINDS.map((kind) => {
    const spec = documentSpec(kind);
    return {
        slug: kind,
        task: documentTask(kind),
        summary: spec.label,
        description:
            spec.description +
            ' The raw response is a PDF for supported text or printable HTML for other scripts.',
        input: 'none',
        options: z.strictObject({
            document: documentSchema,
            paper: z.enum(PAPERS).default('A4').describe('Page size of the PDF and print.'),
            template: z.enum(TEMPLATES).default('Clean').describe('Clean or Classic (serif).'),
        }),
        output: 'text',
        run: async (options) => {
            const summary = summarizeDocument(kind, options.document as DocumentInput);
            // Validated by the options schema above
            const layout = { paper: options.paper, template: options.template } as DocumentLayout;
            const pdf = supportsBusinessPdf(summary)
                ? await documentPdf(summary, layout)
                : undefined;
            const result = {
                number: summary.number,
                items: summary.rows.length,
                total: summary.amounts.at(-1)!.value,
                pdf: !!pdf,
            };
            const text = documentText(summary);
            return carrying<DownloadFiles>(text, summary.filename + '.txt', {
                result,
                html: documentHtml(summary, layout),
                pdf,
            });
        },
        shape: (ran) => dataOf<DownloadFiles>(ran).result,
        raw: (ran) => {
            const { pdf, html } = dataOf<DownloadFiles>(ran);
            return pdf
                ? { body: pdf, mime: 'application/pdf' }
                : { body: html, mime: 'text/html; charset=utf-8' };
        },
        raws: {
            html: { mime: 'text/html', build: (ran) => dataOf<DownloadFiles>(ran).html },
            text: { mime: 'text/plain', build: (ran) => ran.result.copy ?? '' },
        },
        example: {
            body: {
                options: {
                    document: { ...example, ...(kind === 'credit' && { reference: 'INV-0007' }) },
                },
            },
            result: {
                number: '1001',
                items: 1,
                total: kind === 'packing' ? '2' : kind === 'expense' ? 'USD 25.00' : 'USD 50.00',
                pdf: true,
            },
        },
    } satisfies Endpoint;
});
