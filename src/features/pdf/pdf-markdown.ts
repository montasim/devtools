import { PDF_MAX_PAGES } from './limits';
import { openPdf } from './pdf-render';
import { textFile, type PdfOutput } from './pdf-workflow-io';

export interface TextLine {
    text: string;
    /** Type size in points; 0 when unknown (text read from a scan), which reads as body text. */
    size: number;
    /** Distance from the previous line on the same page, in points (0 for a page's first line). */
    gap: number;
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
        if (!line.size) continue;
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
        for (const { text, size, gap } of page) {
            const line = text.trim();
            if (!line) continue;
            const ratio = size ? size / body : 1;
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

/** Text of scanned pages by index (0-based), or undefined when they can't be read here. */
export type ReadScans = (indexes: number[]) => Promise<Map<number, string> | undefined>;

/** Lines of text read from a scan: blank lines start new paragraphs. */
const scanLines = (text: string): TextLine[] =>
    text.split('\n').map((line, i, all) => ({
        text: line,
        size: 0,
        gap: i && !all[i - 1].trim() ? 1 : 0,
    }));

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
        for (const [index, text] of read ?? []) pages[index] = scanLines(text);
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
