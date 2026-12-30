import { markdownPage } from '@/lib/markdown';
import { pdfTextDocument } from '@/lib/pdf-text';
import type { PdfDocument } from '@/lib/pdf-view';
import { wordsOf } from '@/lib/text-counts';
import { ToolError, type RunContext } from '@/tools/define';
import { count } from '@/tools/images/report';
import { openReader } from '@/tools/images/text-reader';
import { docHtml, docMarkdown } from '@/tools/pdf/doc-blocks';
import { bodyOf, pageBlocks } from '@/tools/pdf/page-layout';
import { needWords, readPages, SCAN_DPI } from '@/tools/pdf/page-reader';
import { readLanguages, readsAll, readsScans } from '@/tools/pdf/read-options';
import type { PdfEngine } from '@/tools/pdf/pages';
import { canvasBlob, drawAt, readPdf } from '@/tools/pdf/raster';
import { stemOf } from '@/tools/pdf/report';

type TextLine = { text: string; size: number; gap: number };

async function pageLines(doc: PdfDocument, number: number): Promise<TextLine[]> {
    const { items } = await (await doc.getPage(number)).getTextContent();
    const lines: TextLine[] = [];
    let open: TextLine | undefined;
    let y: number | undefined;
    let last: number | undefined;
    let end = 0;
    for (const item of items) {
        if (!('str' in item)) continue;
        const transform = item.transform as number[];
        const size = Math.hypot(transform[2] ?? 0, transform[3] ?? 0) || item.height;
        const left = transform[4] ?? 0;
        const top = transform[5] ?? 0;
        if (!open || (y !== undefined && item.str && Math.abs(top - y) > size * 0.5)) {
            if (open) lines.push(open);
            open = { text: '', size: 0, gap: last === undefined ? 0 : Math.abs(last - top) };
            last = top;
            end = left;
        }
        if (item.str) y = top;
        const apart = left - end > size * 0.2 && open.text && !/\s$/.test(open.text);
        open.text += (apart && !/^\s/.test(item.str) ? ' ' : '') + item.str;
        end = left + item.width;
        if (item.str.trim()) open.size = Math.max(open.size, size);
        if (item.hasEOL) {
            lines.push(open);
            open = undefined;
        }
    }
    if (open) lines.push(open);
    return lines
        .map((line) => ({ ...line, text: line.text.replace(/\s+/g, ' ').trim() }))
        .filter((line) => line.text);
}

const NO_TEXT = () =>
    new ToolError(
        'This PDF has no text to read',
        'Its pages are pictures, such as scans. Open it in PDF to text and set Read text to Scanned pages too.',
        { tool: 'pdf-to-text', values: { readText: 'Scanned pages too' } },
    );

async function readLines(files: File[], context: RunContext) {
    const { file, doc } = await readPdf(files);
    const pages: TextLine[][] = [];
    for (let number = 1; number <= doc.numPages; number++) {
        context.signal.throwIfAborted();
        pages.push(await pageLines(doc, number));
        context.progress(number, doc.numPages);
    }
    return { file, doc, pages };
}

export const toText: PdfEngine = async (files, o, context) => {
    const { file, doc, pages } = await readLines(files, context);
    const texts = pages.map((lines) =>
        lines
            .map((line, index) => (index && line.gap > line.size * 1.8 ? '\n' : '') + line.text)
            .join('\n'),
    );
    const scans = texts.flatMap((text, index) => (text.trim() ? [] : [index]));
    const reads = readsScans(o.values);
    const wanted = readsAll(o.values) ? [...texts.keys()] : scans;
    if (reads && wanted.length) {
        const reader = await openReader(readLanguages(o.values), context);
        try {
            for (const [at, index] of wanted.entries()) {
                context.signal.throwIfAborted();
                context.stage?.(`Reading page ${index + 1}, ${at + 1} of ${wanted.length}`);
                const { canvas } = await drawAt(doc, index + 1, SCAN_DPI);
                const picture = await canvasBlob(canvas, 'image/png');
                canvas.width = 0;
                texts[index] = (await reader.read(picture)).text.trim();
            }
        } finally {
            reader.close();
        }
    }
    const blank = texts.filter((text) => !text.trim()).length;
    const words = texts.reduce((sum, text) => sum + wordsOf(text).length, 0);
    return {
        files: [],
        base: stemOf(file.name),
        words: {
            label: 'Text (.txt)',
            name: `${stemOf(file.name)}.txt`,
            type: 'text/plain',
            content: words ? pdfTextDocument(texts).join('\n') : '',
        },
        status: [
            blank
                ? `${count(blank, 'page')} without text${reads ? '' : ': they may be scans'}`
                : count(words, 'word'),
            count(texts.length, 'page'),
        ],
        tone: blank ? 'warning' : 'success',
        sections: [
            {
                title: 'Text',
                facts: [
                    ['Words', words.toLocaleString('en-US')],
                    ['Pages with text', `${texts.length - blank} of ${texts.length}`],
                    ...(reads && wanted.length
                        ? [['Read from pictures', count(wanted.length, 'page')] as [string, string]]
                        : []),
                ],
            },
        ],
    };
};

export const toMarkdown: PdfEngine = async (files, o, context) => {
    const { file, pages, unread } = await readPages(files, o, context, {});
    needWords(pages, unread);
    const body = bodyOf(pages.map((page) => page.zones));
    const blocks = pages.flatMap((page) => pageBlocks(page.zones, body));
    const content = `${docMarkdown(blocks)}\n`;
    const titles = blocks.filter((block) => block.kind.startsWith('h')).length;
    const tables = blocks.filter((block) => block.grid).length;
    return {
        files: [],
        words: {
            label: 'Markdown (.md)',
            name: `${stemOf(file.name)}.md`,
            type: 'text/markdown',
            content,
        },
        status: [
            unread
                ? `${count(unread, 'page')} without text: they may be scans`
                : `${count(titles, 'heading')}, ${tables ? `${count(tables, 'table')}, ` : ''}${count(wordsOf(content).length, 'word')}`,
            count(pages.length, 'page'),
        ],
        tone: unread ? 'warning' : 'success',
        sections: [],
    };
};

export const toHtml: PdfEngine = async (files, o, context) => {
    const { file, pages, unread } = await readPages(files, o, context, {});
    needWords(pages, unread);
    const sizes = bodyOf(pages.map((page) => page.zones));
    const all = pages.map((page) => pageBlocks(page.zones, sizes));
    const body = all
        .map(
            (blocks, index) =>
                `<section aria-label="Page ${index + 1}">\n${docHtml(blocks)}\n</section>`,
        )
        .join('\n<hr>\n');
    const html = markdownPage(body, { title: stemOf(file.name) });
    return {
        files: [],
        html,
        words: {
            label: 'HTML (.html)',
            name: `${stemOf(file.name)}.html`,
            type: 'text/html',
            content: html,
        },
        status: [
            unread
                ? `${count(unread, 'page')} without text: they may be scans`
                : count(
                      all.flat().reduce((sum, block) => sum + wordsOf(block.text).length, 0),
                      'word',
                  ),
            count(pages.length, 'page'),
        ],
        tone: unread ? 'warning' : 'success',
        sections: [],
    };
};

const WORDS_A_MINUTE = 225;

export const wordCount: PdfEngine = async (files, _o, context) => {
    const { file, pages } = await readLines(files, context);
    const texts = pages.map((lines) => lines.map((line) => line.text).join('\n'));
    const words = texts.map((text) => wordsOf(text).length);
    const total = words.reduce((sum, value) => sum + value, 0);
    if (!total) throw NO_TEXT();
    const characters = texts.map((text) => Array.from(text.replace(/\n/g, '')).length);
    const all = characters.reduce((sum, value) => sum + value, 0);
    return {
        files: [],
        base: `${stemOf(file.name)}-words`,
        status: [count(total, 'word'), count(pages.length, 'page')],
        tone: 'success',
        sections: [],
        table: {
            title: 'Words on each page',
            stats: [
                ['Words', total.toLocaleString('en-US')],
                ['Characters', all.toLocaleString('en-US')],
                ['Average per page', Math.round(total / pages.length).toLocaleString('en-US')],
                ['Reading time', `${Math.max(1, Math.round(total / WORDS_A_MINUTE))} min`],
            ],
            columns: ['Page', 'Words', 'Characters'],
            rows: words.map((value, index) => [
                String(index + 1),
                value.toLocaleString('en-US'),
                (characters[index] ?? 0).toLocaleString('en-US'),
            ]),
        },
    };
};
