import DESCRIPTIONS from '@/data/tool-descriptions.json' with { type: 'json' };
import type { PathFile } from '@/lib/file-paths';
import { defineTool, type RunContext } from '@/tools/define';
import { readerNeeds } from '@/tools/images/model-needs';
import { reading, type Area } from '@/tools/images/options';
import { readLanguages, readsScans } from '@/tools/pdf/read-options';
import { PDF_WORKER_IDS, pdfJob } from '@/tools/pdf/jobs';
import { pdfOptions, type PdfMark } from '@/tools/pdf/options';
import type { PdfEngine } from '@/tools/pdf/pages';
import { isPdf, pdfResultText, type PdfResult } from '@/tools/pdf/report';
import { runInWorker } from '@/tools/worker-pool';

export type PdfInput = File | PathFile;

type Values = Record<string, unknown>;
type Run = (files: File[], values: Values, context: RunContext) => Promise<PdfResult>;

export const inPdfWorker =
    (id: string): Run =>
    async (files, values, context) =>
        (await runInWorker(pdfJob(id), files, values, context)) as PdfResult;

const raster = () => import('@/tools/pdf/raster');
const text = () => import('@/tools/pdf/text');
const office = () => import('@/tools/pdf/office');

const engine =
    (load: () => Promise<PdfEngine>): Run =>
    async (files, values, context) =>
        (await load())(files, reading(values), context);

const several = (load: () => Promise<PdfEngine>): Run =>
    engine(async () => {
        const [{ eachFile }, one] = await Promise.all([import('@/tools/pdf/batch'), load()]);
        return eachFile(one);
    });

const WHOLE: Area = { x: 0, y: 0, width: 1, height: 1 };

export function landed(area: Area, crop: Area = WHOLE, turn = 0): Area {
    const cut = {
        x: (area.x - crop.x) / crop.width,
        y: (area.y - crop.y) / crop.height,
        width: area.width / crop.width,
        height: area.height / crop.height,
    };
    return Array.from({ length: (((turn / 90) % 4) + 4) % 4 }).reduce<Area>(
        ({ x, y, width, height }) => ({ x: 1 - y - height, y: x, width: height, height: width }),
        cut,
    );
}

console.assert(
    JSON.stringify(landed({ x: 0.25, y: 0, width: 0.5, height: 0.25 }, undefined, 90)) ===
        '{"x":0.75,"y":0.25,"width":0.25,"height":0.5}' &&
        landed({ x: 0.5, y: 0.5, width: 0.25, height: 0.25 }, { ...WHOLE, x: 0.5, width: 0.5 })
            .x === 0,
    'boxes stay on their words when the page is turned or cropped',
);

const covering =
    (id: string): Run =>
    async (files, values, context) => {
        const made = await inPdfWorker(id)(files, values, context);
        const [first] = made.files;
        const marks = (Array.isArray(values.marks) ? values.marks : []) as PdfMark[];
        const hidden = marks.filter((mark) => mark.kind === 'Redact');
        if (!first || !hidden.length) return made;
        const crops = (values.crops ?? {}) as Record<string, Area>;
        const turns = (values.turns ?? {}) as Record<string, number>;
        const { coverAreas } = await raster();
        const { count } = await import('@/tools/images/report');
        const drawn = new File([first.blob], first.name, { type: 'application/pdf' });
        const bytes = await coverAreas(
            drawn,
            Object.fromEntries(
                [...new Set(hidden.map((mark) => mark.page))].map((page) => [
                    page,
                    hidden
                        .filter((mark) => mark.page === page)
                        .map((mark) => landed(mark, crops[page], turns[page])),
                ]),
            ),
            context,
        );
        const name = first.name.replace(/-edited\.pdf$/, '-redacted.pdf');
        return {
            ...made,
            files: [
                {
                    ...first,
                    name,
                    blob: new Blob([Uint8Array.from(bytes)], { type: 'application/pdf' }),
                },
            ],
            status: [`${count(hidden.length, 'area')} covered for good`, made.status[1]],
            tone: 'success',
            sections: [
                {
                    title: 'Good to know',
                    facts: [
                        ['Under the boxes', 'The words are gone, not just covered'],
                        ['Text', 'Pages are images now, so nothing can be selected'],
                    ],
                },
            ],
        };
    };

const PAGE_RUNS: Record<string, Run> = {
    'pdf-editor': covering('pdf-editor'),
    'pdf-studio': covering('pdf-studio'),
    'redact-pdf': covering('redact-pdf'),
    'crop-pdf': async (files, values, context) => {
        const { cropOptions } = await raster();
        const found = await cropOptions(files, reading(values), context);
        return inPdfWorker('crop-pdf')(files, found, context);
    },
    'protect-pdf': async (files, values, context) => {
        if (values.asImages !== true || !values.newPassword)
            return inPdfWorker('protect-pdf')(files, values, context);
        const [file] = files;
        const made = await (await raster()).flatPages(false)(
            files,
            reading({ colors: 'Color', format: 'JPEG', dpi: 150, quality: 85 }),
            context,
        );
        const drawn = made.files.map(
            ({ blob, name }) => new File([blob], file?.name ?? name, { type: 'application/pdf' }),
        );
        return inPdfWorker('protect-pdf')(drawn, values, context);
    },
    'pdf-to-word': several(async () => (await import('@/tools/pdf/to-word')).pdfToWord),
    'pdf-to-excel': several(async () => (await import('@/tools/pdf/to-excel')).pdfToExcel),
    'pdf-to-powerpoint': several(async () => (await import('@/tools/pdf/to-slides')).pdfToSlides),
    'pdf-to-epub': several(async () => (await import('@/tools/pdf/epub')).pdfToEpub),
    'epub-to-pdf': several(async () => (await import('@/tools/pdf/epub')).epubToPdf),
    'pdf-to-pdfa': several(async () => (await import('@/tools/pdf/pdfa')).toPdfA),
    'repair-pdf': several(async () => (await import('@/tools/pdf/repair')).repairPdf),
    'ocr-pdf': several(async () => (await import('@/tools/pdf/read-scans')).searchableScan),
    'file-to-pdf': engine(async () => (await import('@/tools/pdf/any-file')).fileToPdf),
    'file-to-images': engine(async () => (await import('@/tools/pdf/any-file')).fileToImages),
    'pdf-to-jpg': async (files, values, context) =>
        (await raster()).pageImages('pdf-to-jpg')(files, reading(values), context),
    'pdf-to-png': async (files, values, context) =>
        (await raster()).pageImages('pdf-to-png')(files, reading(values), context),
    'pdf-to-webp': async (files, values, context) =>
        (await raster()).pageImages('pdf-to-webp')(files, reading(values), context),
    'rasterize-pdf': async (files, values, context) =>
        (await raster()).flatPages(false)(files, reading(values), context),
    'pdf-to-black-and-white': async (files, values, context) =>
        (await raster()).flatPages(true)(files, reading(values), context),
    'pdf-screenshot': async (files, values, context) =>
        (await raster()).screenshot(files, reading(values), context),
    'pdf-attachment-extractor': async (files, values, context) =>
        (await raster()).attachments(files, reading(values), context),
    'pdf-to-text': async (files, values, context) =>
        (await text()).toText(files, reading(values), context),
    'pdf-to-html': async (files, values, context) =>
        (await text()).toHtml(files, reading(values), context),
    'pdf-to-markdown': async (files, values, context) =>
        (await text()).toMarkdown(files, reading(values), context),
    'pdf-word-counter': async (files, values, context) =>
        (await text()).wordCount(files, reading(values), context),
    'word-to-pdf': async (files, values, context) =>
        (await office()).wordToPdf(files, reading(values), context),
    'excel-to-pdf': async (files, values, context) =>
        (await office()).sheetToPdf(files, reading(values), context),
    'powerpoint-to-pdf': async (files, values, context) =>
        (await office()).slidesToPdf(files, reading(values), context),
    'html-to-pdf': async (files, values, context) =>
        (await office()).htmlToPdf(files, reading(values), context),
};

const HELPERS = new Set(['open-locked', 'form-fields', 'text-lines', 'blank-form']);

export const PDF_TOOL_IDS = [
    ...new Set([...PDF_WORKER_IDS.filter((id) => !HELPERS.has(id)), ...Object.keys(PAGE_RUNS)]),
];

const fileOf = (item: PdfInput) => (item instanceof File ? item : item.file);

const DOWNLOADS: Record<string, string[]> = {
    'pdf-to-text': ['Text'],
    'pdf-to-html': ['HTML'],
    'pdf-to-markdown': ['Markdown'],
    'pdf-to-word': ['Word', 'ZIP'],
    'pdf-to-excel': ['Excel', 'CSV', 'JSON'],
    'pdf-to-powerpoint': ['PowerPoint', 'ZIP'],
    'pdf-to-epub': ['EPUB', 'ZIP'],
    'file-to-images': ['JPEG', 'PNG', 'WebP', 'ZIP'],
};

const READS = new Set([
    'pdf-to-text',
    'pdf-to-html',
    'pdf-to-markdown',
    'pdf-to-word',
    'pdf-to-excel',
    'pdf-to-powerpoint',
    'pdf-to-epub',
]);

function needsOf(id: string) {
    if (id === 'ocr-pdf') return (options: Values) => readerNeeds(readLanguages(options));
    if (!READS.has(id)) return undefined;
    return (options: Values) => (readsScans(options) ? readerNeeds(readLanguages(options)) : []);
}

export const pdfTools = PDF_TOOL_IDS.map((id) => {
    const run = PAGE_RUNS[id] ?? inPdfWorker(id);
    return defineTool<ReturnType<typeof pdfOptions>, PdfInput[], PdfResult>({
        id,
        description: (DESCRIPTIONS as Record<string, string>)[id] ?? '',
        input: 'files',
        output: 'pdf',
        options: pdfOptions(id),
        run: (input, values, context) => run(input.map(fileOf), values, context),
        summary: (result) => result.status.filter(Boolean),
        downloads: DOWNLOADS[id] ?? ['PDF', 'ZIP'],
        emailText: pdfResultText,
        effects: 'none',
        runsIn: 'page',
        varies: true,
        models: needsOf(id),
        examples: [],
    });
});

const IDS = new Set(PDF_TOOL_IDS);

export const isPdfTool = (id: string) => IDS.has(id);

export const madePdf = (result: PdfResult) => result.files.find((file) => isPdf(file.blob));
