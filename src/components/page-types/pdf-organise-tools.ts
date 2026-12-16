import {
    byteSize,
    compressedBytes,
    imageBytes,
    pagePixels,
    parsePageRange,
    type ImageFormat,
} from '@/lib/pdf-pages';

export type PdfOrganiseTool = {
    name: string;
    detail: string;
    source?: 'images' | 'document';
    pages: number;
    work: string;
    verb: string;
    pick?: number[] | 'all' | 'odd';
    group?: number;
    order?: 'reverse' | 'interleave';
    status: string;
    format?: ImageFormat;
};

const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index - 1);

export const PDF_ORGANISE_TOOLS: Record<string, PdfOrganiseTool> = {
    'pdf-workflow-images-to-pdf': {
        name: '6 images',
        detail: 'JPG and PNG · 14 MB',
        source: 'images',
        pages: 6,
        work: 'Making the PDF',
        verb: 'Place the images',
        status: '{total} images · {paper} · {setting.margin} pt margin · {selected} selected',
    },
    'pdf-workflow-compress': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        work: 'Compressing the PDF',
        verb: 'Shrink the pages',
        status: '8.6 MB now · {compressed} after',
    },
    'pdf-workflow-rasterize': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        work: 'Rasterizing pages',
        verb: 'Render the pages',
        status: '{total} pages become {setting.format} images · {image} · about {all} in all · text can’t be selected after',
    },
    'pdf-workflow-grayscale': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        work: 'Removing colour',
        verb: 'Convert the pages',
        status: '{total} pages to {tone} at {setting.dpi} DPI',
    },
    'pdf-workflow-split': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        group: 4,
        work: 'Splitting the PDF',
        verb: 'Write the parts',
        status: 'Makes {groups} files: {parts}',
    },
    'pdf-workflow-extract-pages': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: range(2, 4),
        work: 'Extracting pages',
        verb: 'Copy the pages',
        status: '{selected} pages go into the new PDF',
    },
    'pdf-workflow-delete-pages': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: range(5, 6),
        work: 'Deleting pages',
        verb: 'Rewrite the PDF',
        status: '{selected} pages will be deleted · {rest} stay',
    },
    'pdf-pages': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: [],
        work: 'Saving the new order',
        verb: 'Rewrite the PDF',
        status: 'Drag pages to reorder · {selected} selected · images at {dpi}',
    },
    'pdf-workflow-duplicate-pages': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: [0],
        work: 'Duplicating pages',
        verb: 'Copy the pages',
        status: '{selected} pages will be copied in place',
    },
    'pdf-workflow-reverse-pages': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        order: 'reverse',
        work: 'Reversing pages',
        verb: 'Rewrite the PDF',
        status: 'Pages run from {total} to 1',
    },
    'pdf-workflow-remove-range': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: range(9, 12),
        work: 'Removing pages',
        verb: 'Rewrite the PDF',
        status: '{selected} pages will be removed · {rest} stay',
    },
    'pdf-workflow-word-to-pdf': {
        name: 'proposal.docx',
        detail: 'Word · 6 pages',
        source: 'document',
        pages: 6,
        work: 'Converting to PDF',
        verb: 'Lay out the pages',
        status: '{total} pages · A4 portrait',
    },
    'pdf-workflow-excel-to-pdf': {
        name: 'rates.xlsx',
        detail: 'Excel · 3 sheets',
        source: 'document',
        pages: 3,
        work: 'Converting to PDF',
        verb: 'Lay out the sheets',
        status: 'One page per sheet · A4 {orientation}',
    },
    'pdf-workflow-powerpoint-to-pdf': {
        name: 'pitch.pptx',
        detail: 'PowerPoint · 14 slides',
        source: 'document',
        pages: 14,
        work: 'Converting to PDF',
        verb: 'Lay out the slides',
        status: 'One page per slide',
    },
    'pdf-workflow-html-to-pdf': {
        name: 'page.html',
        detail: 'HTML · 18 KB',
        source: 'document',
        pages: 2,
        work: 'Converting to PDF',
        verb: 'Print the page',
        status: '{total} pages · A4 portrait · from {source}',
    },
    'pdf-workflow-to-webp': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: 'all',
        format: 'WebP',
        work: 'Making WebP images',
        verb: 'Render the pages',
        status: '{selected} pages become WebP images · {image} · about {each} each',
    },
    'pdf-workflow-to-jpg': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: 'all',
        format: 'JPEG',
        work: 'Making JPG images',
        verb: 'Render the pages',
        status: '{selected} pages become JPG images · {image} · about {each} each',
    },
    'pdf-workflow-to-png': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: 'all',
        format: 'PNG',
        work: 'Making PNG images',
        verb: 'Render the pages',
        status: '{selected} pages become PNG images · {image} · about {each} each',
    },
    'pdf-workflow-odd-even': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: 'odd',
        work: 'Extracting pages',
        verb: 'Copy the pages',
        status: '{selected} pages kept · {rest} left out',
    },
    'pdf-workflow-n-up': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        group: 4,
        work: 'Putting pages on sheets',
        verb: 'Lay out the sheets',
        status: '{total} pages on {groups} {paper} sheets · {setting.gap} pt gap',
    },
    'pdf-workflow-booklet': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        group: 4,
        work: 'Making the booklet',
        verb: 'Impose the sheets',
        status: 'Prints on {groups} {paper} sheets, both sides · {setting.gap} pt gutter · binds on the {binding}',
    },
    'pdf-workflow-resize': {
        name: 'report.pdf',
        detail: '12 pages · mixed sizes',
        pages: 12,
        pick: 'all',
        work: 'Resizing pages',
        verb: 'Scale the pages',
        status: '{selected} pages change to {paper} · {fit}',
    },
    'pdf-workflow-margins': {
        name: 'report.pdf',
        detail: '12 pages · 8.6 MB',
        pages: 12,
        pick: 'all',
        work: 'Adding margins',
        verb: 'Grow the pages',
        status: '{selected} pages get {margins} margins',
    },
    'pdf-workflow-interleave': {
        name: 'fronts.pdf + backs.pdf',
        detail: '6 + 6 pages',
        pages: 12,
        group: 1,
        order: 'interleave',
        work: 'Interleaving scans',
        verb: 'Pair the pages',
        status: '{backs} · {total} pages',
    },
};

type Setting = (key: string) => string | number | boolean | undefined;

export type GridPlan = { key: string; pick: number[]; parts?: number[][]; error?: string };

const chunks = (count: number, size: number) =>
    Array.from({ length: Math.ceil(count / size) }, (_, part) =>
        Array.from(
            { length: Math.min(size, count - part * size) },
            (_, index) => part * size + index,
        ),
    );

export function gridPlan(tool: PdfOrganiseTool, setting: Setting): GridPlan {
    const all = Array.from({ length: tool.pages }, (_, index) => index);
    if (tool.pick === 'odd') {
        const even = setting('parity') === 'Even';
        return {
            key: even ? 'even' : 'odd',
            pick: all.filter((index) => index % 2 === (even ? 1 : 0)),
        };
    }
    const typed = String(setting('range') ?? '');
    const range = parsePageRange(typed, tool.pages);
    const mode = setting('mode');
    if (range && 'pages' in range && (mode === 'Ranges' || mode === undefined)) {
        const indices = range.pages.map((page) => page - 1);
        return mode === 'Ranges'
            ? {
                  key: typed,
                  pick: [],
                  parts: range.parts.map((part) => part.map((page) => page - 1)),
              }
            : { key: typed, pick: indices };
    }
    const group =
        mode === 'Every page'
            ? 1
            : mode === 'Every N pages'
              ? Math.max(1, Number(setting('step')) || 2)
              : setting('per') !== undefined
                ? Math.max(1, Number(setting('per')) || 4)
                : tool.group;
    return {
        key: range ? typed : 'base',
        pick: tool.pick === 'all' ? all : (tool.pick ?? []),
        parts: group ? chunks(tool.pages, group) : undefined,
        error: range && 'error' in range ? range.error : undefined,
    };
}

const PAPER_INCHES: Record<string, [number, number]> = {
    A4: [8.27, 11.69],
    Letter: [8.5, 11],
    Legal: [8.5, 14],
    A3: [11.69, 16.54],
    A5: [5.83, 8.27],
};

export function paperAspect(setting: Setting) {
    const inches = PAPER_INCHES[String(setting('paper'))];
    if (!inches) return undefined;
    return setting('orientation') === 'Landscape' ? inches[1] / inches[0] : inches[0] / inches[1];
}

export function interleavedPage(index: number, pages: number, reversed: boolean) {
    const sheet = Math.floor(index / 2) + 1;
    return index % 2 === 1 && reversed ? pages / 2 - sheet + 1 : sheet;
}

export function gridStatus(
    tool: PdfOrganiseTool,
    plan: Pick<GridPlan, 'parts' | 'error'>,
    selected: number,
    setting: Setting = () => undefined,
): string {
    const number = (key: string, fallback: number) => {
        const value = Number(setting(key));
        return setting(key) === undefined || !Number.isFinite(value) ? fallback : value;
    };
    const paper = String(setting('paper') ?? 'Image size');
    const dpi = Number.parseInt(String(setting('dpi') ?? '150'), 10) || 150;
    const format: ImageFormat = tool.format ?? (setting('format') === 'PNG' ? 'PNG' : 'JPEG');
    const each = imageBytes(format, dpi, number('quality', 90));
    const [width, height] = pagePixels(dpi);
    const parts = plan.parts ?? [];
    const source = String(setting('source') ?? '');
    const values: Record<string, string | number> = {
        total: tool.pages,
        selected,
        rest: tool.pages - selected,
        groups: plan.parts ? parts.length : 1,
        parts: parts
            .map((part) => {
                const from = (part[0] ?? 0) + 1;
                const to = (part.at(-1) ?? 0) + 1;
                return from === to ? `${from}` : `${from}–${to}`;
            })
            .join(', '),
        paper: PAPER_INCHES[paper]
            ? `${paper} ${String(setting('orientation') ?? 'Portrait').toLowerCase()}`
            : 'each page the size of its image',
        orientation: String(setting('orientation') ?? 'Portrait').toLowerCase(),
        dpi: `${dpi} DPI (${Math.round(8.27 * dpi)} × ${Math.round(11.69 * dpi)} px)`,
        image: `${width} × ${height} px`,
        each: byteSize(each),
        all: byteSize(each * tool.pages),
        tone:
            setting('tone') === 'Black & white'
                ? `black & white (threshold ${number('threshold', 50)}%)`
                : 'grayscale',
        source: source.trim() ? `${byteSize(new Blob([source]).size)} of pasted HTML` : tool.name,
        binding: `${String(setting('binding') ?? 'Left').toLowerCase()} edge`,
        fit:
            setting('fit') === 'Stretch'
                ? 'stretched to fill the page'
                : 'scaled to fit, proportions kept',
        margins: `${['top', 'right', 'bottom', 'left'].map((side) => number(side, 18)).join(' / ')} pt`,
        compressed:
            setting('mode') === 'Target size'
                ? `${String(setting('target') ?? '2 MB')} or less`
                : setting('mode') === 'Smaller images'
                  ? `about ${byteSize(compressedBytes(8.6 * 1024 * 1024, number('dpi', 120), number('quality', 70)))}`
                  : 'about 7.4 MB, nothing lost',
        backs:
            setting('backs') === 'Reverse'
                ? `Backs reversed: front 1, back ${tool.pages / 2}, front 2, back ${tool.pages / 2 - 1}…`
                : 'Front 1, back 1, front 2, back 2…',
    };
    const status = tool.status.replace(
        /\{(setting\.)?(\w+)\}/g,
        (_, own: string | undefined, name: string) =>
            String((own ? setting(name) : values[name]) ?? ''),
    );
    return plan.error ? `Page list not used: ${plan.error} · ${status}` : status;
}

const SPLIT_CHECK: PdfOrganiseTool = {
    name: '',
    detail: '',
    pages: 12,
    work: '',
    verb: '',
    status: '',
};

console.assert(
    gridStatus({ ...SPLIT_CHECK, status: '{parts}' }, { parts: chunks(12, 5) }, 0) ===
        '1–5, 6–10, 11–12',
    'split parts',
);
console.assert(
    gridStatus({ ...SPLIT_CHECK, status: '{paper} {setting.margin}' }, {}, 0, (key) =>
        key === 'paper' ? 'A4' : key === 'margin' ? 12 : undefined,
    ) === 'A4 portrait 12',
    'paper and settings in the status',
);
console.assert(
    gridStatus(
        { ...SPLIT_CHECK, status: '{groups}: {parts}' },
        gridPlan({ ...SPLIT_CHECK, group: 4 }, (key) =>
            key === 'mode' ? 'Ranges' : key === 'range' ? '1-3, 7' : undefined,
        ),
        0,
    ) === '2: 1–3, 7',
    'split by typed ranges',
);
console.assert(
    gridPlan({ ...SPLIT_CHECK, pick: [0] }, (key) => (key === 'range' ? '2-3' : undefined)).pick
        .length === 2,
    'range picks pages',
);
console.assert(interleavedPage(3, 12, true) === 5, 'reversed backs');
