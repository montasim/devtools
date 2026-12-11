import { PDF_MAX_PAGES } from './limits';
import { openPdf } from './pdf-render';
import { textFile, type PdfOutput } from './pdf-workflow-io';

export interface TextLine {
    text: string;
    size: number;
    /** Distance from the previous line on the same page, in points (0 for a page's first line). */
    gap: number;
    /** Size against the body text, when known apart from the document's (lines read from a scan). */
    ratio?: number;
}

const BULLET = /^[•◦▪▫‣●○■□–-]\s*/;
const NUMBERED = /^\d{1,3}[.)]\s/;

/**
 * Lines of the text layer as Markdown: larger type becomes headings, bullets become lists,
 * and lines close together join into paragraphs.
 */
export function linesToMarkdown(pages: TextLine[][]) {
    const weights = new Map<number, number>();
    for (const line of pages.flat()) {
        if (line.ratio !== undefined) continue;
        const size = Math.round(line.size);
        weights.set(size, (weights.get(size) ?? 0) + line.text.length);
    }
    const body = [...weights].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
    const blocks: string[] = [];
    let paragraph = '';
    const flush = () => {
        if (paragraph.trim()) blocks.push(paragraph.trim());
        paragraph = '';
    };
    for (const page of pages) {
        flush();
        for (const { text, size, gap, ratio: known } of page) {
            const line = text.trim();
            if (!line) continue;
            const ratio = known ?? size / body;
            const level =
                line.length <= 120
                    ? ratio >= 1.6
                        ? 1
                        : ratio >= 1.3
                          ? 2
                          : ratio >= 1.12
                            ? 3
                            : 0
                    : 0;
            if (level) {
                flush();
                blocks.push('#'.repeat(level) + ' ' + line);
            } else if (BULLET.test(line) || NUMBERED.test(line)) {
                flush();
                paragraph = BULLET.test(line) ? '- ' + line.replace(BULLET, '') : line;
            } else if (paragraph && gap > size * 1.8) {
                flush();
                paragraph = line;
            } else if (paragraph.endsWith('-') && !paragraph.endsWith(' -')) {
                paragraph = paragraph.slice(0, -1) + line;
            } else paragraph = paragraph ? paragraph + ' ' + line : line;
        }
    }
    flush();
    // Consecutive list items stay together; everything else is separated by a blank line.
    return blocks
        .map((block, i) =>
            i && /^(- |\d{1,3}[.)] )/.test(block) && /^(- |\d{1,3}[.)] )/.test(blocks[i - 1])
                ? '\n' + block
                : '\n\n' + block,
        )
        .join('')
        .trim();
}

/** A line or word read from a scan, with its box in page units (y grows downwards). */
export interface ScanItem {
    text: string;
    x: number;
    y: number;
    height: number;
}
/** Scanned pages read by index (0-based), or undefined when they can't be read here. */
export type ReadScans = (
    indexes: number[],
) => Promise<Map<number, { items: ScanItem[] }> | undefined>;

/**
 * Lines of a scanned page. A box height is not a font size, so each line's size is measured
 * against this page's median line: larger lines become headings as on typed pages.
 */
export function scanLines(items: readonly ScanItem[]): TextLine[] {
    const rows: { parts: ScanItem[]; y: number; height: number }[] = [];
    const sorted = items.filter((i) => i.text.trim()).sort((a, b) => a.y - b.y || a.x - b.x);
    for (const item of sorted) {
        const row = rows.at(-1);
        if (row && Math.abs(item.y - row.y) < Math.min(item.height, row.height) / 2) {
            row.parts.push(item);
            row.height = Math.max(row.height, item.height);
        } else rows.push({ parts: [item], y: item.y, height: item.height });
    }
    const heights = rows.map((r) => r.height).sort((a, b) => a - b);
    const mid = heights.length / 2;
    const body = (heights[Math.floor(mid)] + heights[Math.ceil(mid) - 1]) / 2 || 1;
    return rows.map((row, i) => ({
        text: row.parts
            .sort((a, b) => a.x - b.x)
            .map((p) => p.text.trim())
            .join(' '),
        size: row.height,
        gap: i ? row.y - rows[i - 1].y : 0,
        ratio: row.height / body,
    }));
}

if (import.meta.env.DEV) {
    // Heights as OCRia reads a title, body lines and a subheading
    const md = linesToMarkdown([
        scanLines([
            { text: 'Lease Agreement', x: 83, y: 100, height: 65.8 },
            { text: 'The tenant pays rent', x: 89, y: 220, height: 41.1 },
            { text: 'by transfer.', x: 88, y: 262, height: 37 },
            { text: 'The deposit is two months.', x: 90, y: 346, height: 37 },
            { text: 'Signatures', x: 83, y: 439, height: 53.4 },
            { text: 'both parties.', x: 200, y: 511, height: 40.5 },
            { text: 'Signed by', x: 89, y: 512, height: 40 },
        ]),
    ]);
    console.assert(
        md ===
            '# Lease Agreement\n\nThe tenant pays rent by transfer.\n\nThe deposit is two months.\n\n## Signatures\n\nSigned by both parties.',
        'scanLines',
        md,
    );
}

export async function pdfToMarkdown(
    file: File,
    password: string,
    signal: AbortSignal,
    readScans?: ReadScans,
): Promise<PdfOutput> {
    const doc = await openPdf(new Uint8Array(await file.arrayBuffer()), password || undefined);
    try {
        if (doc.numPages > PDF_MAX_PAGES) throw new Error('Choose a PDF with 250 pages or fewer.');
        const pages: TextLine[][] = [];
        for (let index = 1; index <= doc.numPages; index++) {
            signal.throwIfAborted();
            const page = await doc.getPage(index);
            const lines: TextLine[] = [];
            let current: TextLine | undefined;
            let y: number | undefined;
            let lastY: number | undefined;
            for (const item of (await page.getTextContent()).items) {
                if (!('str' in item)) continue;
                const size = Math.hypot(item.transform[2], item.transform[3]) || item.height;
                const top = item.transform[5];
                if (!current || (y !== undefined && Math.abs(top - y) > size * 0.5)) {
                    if (current) lines.push(current);
                    current = {
                        text: '',
                        size: 0,
                        gap: lastY === undefined ? 0 : Math.abs(lastY - top),
                    };
                    lastY = top;
                }
                y = top;
                current.text += item.str;
                if (item.str.trim()) current.size = Math.max(current.size, size);
                if (item.hasEOL) {
                    lines.push(current);
                    current = undefined;
                }
            }
            if (current) lines.push(current);
            pages.push(lines);
            page.cleanup();
        }
        const scanned = pages.flatMap((lines, index) =>
            lines.some((line) => line.text.trim()) ? [] : [index],
        );
        const read = scanned.length ? await readScans?.(scanned) : undefined;
        for (const [index, page] of read ?? []) pages[index] = scanLines(page.items);
        const markdown = linesToMarkdown(pages);
        const scans = read ? 0 : scanned.length;
        if (!markdown)
            return {
                summary: 'No text layer found. Scanned pages need OCR first.',
                empty: true,
                scans,
            };
        const stem = file.name.replace(/\.[^.]+$/, '') || 'document';
        const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);
        return {
            scans,
            summary:
                plural(doc.numPages, 'page', 'pages') +
                ' converted' +
                (read
                    ? `; ${plural(scanned.length, 'scan', 'scans')} read on this device`
                    : scans
                      ? `; ${plural(scans, 'scanned page has', 'scanned pages have')} no text yet`
                      : ''),
            text: markdown,
            files: [textFile(markdown + '\n', stem + '.md', 'text/markdown')],
        };
    } finally {
        await doc.loadingTask.destroy();
    }
}
