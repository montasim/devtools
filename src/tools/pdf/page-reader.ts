import type { Page } from 'tesseract.js';

import { pdfPageSize, type PdfDocument } from '@/lib/pdf-view';
import { ToolError, type RunContext } from '@/tools/define';
import type { Options } from '@/tools/images/options';
import { openReader, type TextReader } from '@/tools/images/text-reader';
import {
    drawnOn,
    laidOut,
    piecesOf,
    rowsOf,
    textRuns,
    wordsIn,
    type Box,
    type PageDrawing,
    type Run,
    type Zone,
} from '@/tools/pdf/page-layout';
import { READ_MODES, readLanguages, readsScans, SCAN_TITLE } from '@/tools/pdf/read-options';
import { canvasBlob, drawAt, readPdf } from '@/tools/pdf/raster';
import { takeLines } from '@/tools/pdf/scan-lines';

export const SCAN_DPI = 200;
const PICTURE_DPI = 200;
const LOOK_DPI = 144;
const HEAVY_PNG = 150 * 1024;

export type ReadPage = {
    number: number;
    width: number;
    height: number;
    scanned: boolean;
    drawing: PageDrawing;
    zones: Zone[];
    background?: Blob;
    shots: Map<string, Blob>;
};

export type Wants = { colors?: boolean; shots?: boolean; background?: boolean; running?: boolean };

export const shotKey = ({ x, y, w, h }: Box) => [x, y, w, h].map(Math.round).join();

let ruler: CanvasRenderingContext2D | null = null;

function fitSize(words: { text: string; width: number }[], guess: number) {
    ruler ??= document.createElement('canvas').getContext('2d');
    if (!ruler) return guess;
    ruler.font = '100px Arial, "Liberation Sans", sans-serif';
    let [seen, wanted] = [0, 0];
    for (const { text, width } of words) {
        seen += width;
        wanted += ruler.measureText(text).width / 100;
    }
    const fit = wanted ? seen / wanted : guess;
    return Math.round(Math.min(guess * 1.35, Math.max(guess * 0.8, fit)) * 2) / 2;
}

const DOT = /^[«»°·¢©®*+■●]$/;

function withoutStacks(runs: Run[]) {
    const short = runs.filter((run) => run.text.length < 3);
    const stacked = (run: Run) =>
        short.filter(
            (one) =>
                Math.abs(one.x + one.w / 2 - run.x - run.w / 2) < run.size * 0.8 &&
                Math.abs(one.y - run.y) < run.size * 6,
        );
    const odd = short.filter((run) => {
        const own = stacked(run);
        return own.length > 2 && own.some((one) => /^[^\p{L}\p{N}•]+$/u.test(one.text));
    });
    return runs.filter((run) => !odd.includes(run));
}

function evened(runs: Run[]) {
    const sizes = runs.map((run) => run.size).sort((a, b) => a - b);
    const usual = sizes[Math.floor(sizes.length / 2)] ?? 0;
    for (const run of runs) if (Math.abs(run.size - usual) < usual * 0.15) run.size = usual;
    return runs;
}

export function scanRuns(page: Page, dpi: number): Run[] {
    const scale = 72 / dpi;
    const runs = (page.blocks ?? []).flatMap((block) =>
        block.paragraphs.flatMap((paragraph) =>
            paragraph.lines.flatMap((line) => {
                const { x0, x1, y0, y1 } = line.baseline;
                const tall = Math.min(
                    line.rowAttributes.rowHeight || line.bbox.y1 - line.bbox.y0,
                    (line.bbox.y1 - line.bbox.y0) * 1.35,
                );
                const alone = line.words.length === 1 && line.words[0].text.length < 3;
                if (alone && line.words[0].confidence < 70) return [];
                const size = fitSize(
                    line.words.map(({ text, bbox }) => ({
                        text,
                        width: (bbox.x1 - bbox.x0) * scale,
                    })),
                    Math.max(4, tall * scale * 0.9),
                );
                return line.words.flatMap((word, index): Run[] => {
                    if (!word.text.trim() || word.confidence < 20) return [];
                    const share = x1 > x0 ? (word.bbox.x0 - x0) / (x1 - x0) : 0;
                    return [
                        {
                            text:
                                !index && line.words.length > 1 && DOT.test(word.text)
                                    ? '•'
                                    : word.text,
                            x: word.bbox.x0 * scale,
                            y: (y0 + (y1 - y0) * share) * scale,
                            w: (word.bbox.x1 - word.bbox.x0) * scale,
                            size,
                            bold: false,
                            italic: false,
                            family: 'sans',
                            font: 'Arial',
                            color: '#000000',
                            angle: 0,
                            spaced: true,
                        },
                    ];
                });
            }),
        ),
    );
    return evened(withoutStacks(runs));
}

export async function scanPage(doc: PdfDocument, number: number, reader: TextReader) {
    const { canvas, width } = await drawAt(doc, number, SCAN_DPI);
    const dpi = (canvas.width / width) * 72;
    const pen = canvas.getContext('2d');
    const pixels = pen?.getImageData(0, 0, canvas.width, canvas.height);
    const rules = pixels ? takeLines(pixels, dpi) : [];
    if (pixels && rules.length) pen?.putImageData(pixels, 0, 0);
    const picture = await canvasBlob(canvas, 'image/png');
    canvas.width = 0;
    return { runs: scanRuns(await reader.read(picture, true), dpi), rules };
}

async function drawBare(doc: PdfDocument, number: number, dpi: number, words: boolean) {
    const page = await doc.getPage(number);
    const viewport = page.getViewport({ scale: dpi / 72 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const pen = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!pen) throw new ToolError('This browser can’t draw pages', 'Use a newer browser.');
    if (!words) {
        pen.fillText = () => undefined;
        pen.strokeText = () => undefined;
    }
    await page.render({ canvas, viewport }).promise;
    return { canvas, pen, scale: dpi / 72 };
}

const hex = (parts: ArrayLike<number>) =>
    `#${[0, 1, 2].map((at) => (parts[at] ?? 0).toString(16).padStart(2, '0')).join('')}`;

export function inkBetween(plain: Uint8ClampedArray, words: Uint8ClampedArray) {
    let best = 0;
    let color = '#000000';
    for (let at = 0; at < words.length; at += 4) {
        const change =
            Math.abs(words[at] - plain[at]) +
            Math.abs(words[at + 1] - plain[at + 1]) +
            Math.abs(words[at + 2] - plain[at + 2]);
        if (change > best) {
            best = change;
            color = hex(words.subarray(at, at + 3));
        }
    }
    const dark = [1, 3, 5].every((at) => Number.parseInt(color.slice(at, at + 2), 16) < 48);
    return dark ? '#000000' : color;
}

type Drawn = Awaited<ReturnType<typeof drawBare>>;

export function runBox({ x, y, w, size, angle }: Run): Box {
    const theta = (angle * Math.PI) / 180;
    const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
    const wide = Math.min(w, 60);
    const corners = [0, wide].flatMap((along) =>
        [-size * 0.75, size * 0.2].map((down) => [
            x + along * cos - down * sin,
            y + along * sin + down * cos,
        ]),
    );
    const left = Math.min(...corners.map(([at]) => at));
    const top = Math.min(...corners.map(([, at]) => at));
    return {
        x: left,
        y: top,
        w: Math.max(...corners.map(([at]) => at)) - left,
        h: Math.max(...corners.map(([, at]) => at)) - top,
    };
}

function paintRuns(runs: Run[], bare: Drawn, full: Drawn) {
    for (const run of runs) {
        const box = runBox(run);
        const x = Math.max(0, Math.floor(box.x * bare.scale));
        const y = Math.max(0, Math.floor(box.y * bare.scale));
        const w = Math.min(bare.canvas.width - x, Math.ceil(box.w * bare.scale));
        const h = Math.min(bare.canvas.height - y, Math.ceil(box.h * bare.scale));
        if (w < 1 || h < 1) continue;
        run.color = inkBetween(
            bare.pen.getImageData(x, y, w, h).data,
            full.pen.getImageData(x, y, w, h).data,
        );
    }
}

async function lightBlob(canvas: HTMLCanvasElement) {
    const png = await canvasBlob(canvas, 'image/png');
    if (png.size < HEAVY_PNG) return png;
    const jpeg = await canvasBlob(canvas, 'image/jpeg', 0.9);
    return jpeg.size < png.size ? jpeg : png;
}

function cutShot({ canvas, scale }: Drawn, box: Box) {
    const cut = document.createElement('canvas');
    cut.width = Math.max(1, Math.round(box.w * scale));
    cut.height = Math.max(1, Math.round(box.h * scale));
    cut.getContext('2d')?.drawImage(canvas, -Math.round(box.x * scale), -Math.round(box.y * scale));
    return cut;
}

function hideBoxes({ pen, scale }: Drawn, boxes: Box[]) {
    for (const { x, y, w, h } of boxes) {
        const [px, py] = [Math.max(0, (x - 2) * scale), Math.max(0, y * scale)];
        pen.fillStyle = hex(pen.getImageData(Math.floor(px), Math.floor(py), 1, 1).data);
        pen.fillRect(x * scale, y * scale, w * scale, h * scale);
    }
}

function hideWords(drawn: Drawn, runs: Run[]) {
    const boxes: Box[] = [];
    for (const { runs: row } of piecesOf(runs)) {
        const x = Math.min(...row.map((run) => run.x)) - 1;
        const right = Math.max(...row.map((run) => run.x + run.w)) + 1;
        const size = Math.max(...row.map((run) => run.size));
        const top = Math.min(...row.map((run) => run.y)) - size * 0.95;
        boxes.push({ x, y: top, w: right - x, h: size * 1.3 });
    }
    hideBoxes(drawn, boxes);
}

const PAGE_NUMBER = /^(?:[–—-]\s*)?(?:page\s+)?\d{1,4}(?:\s*(?:of|\/)\s*\d{1,4})?(?:\s*[–—-])?$/i;
const EDGE = 0.09;

export function dropRunning(pages: Pick<ReadPage, 'height' | 'drawing'>[]) {
    if (pages.length < 2) return;
    const rows = pages.map(({ height, drawing }) =>
        rowsOf(drawing.runs.filter((run) => !run.angle))
            .filter((row) => {
                const y = row[0].y;
                return y < height * EDGE || y > height * (1 - EDGE);
            })
            .map((row) => {
                const text = wordsIn(row);
                const key = text.replace(/\d+/g, '#').toLowerCase();
                return { row, text, key: `${row[0].y < height / 2 ? 'top' : 'end'}:${key}` };
            }),
    );
    const seen = new Map<string, number>();
    for (const page of rows)
        for (const key of new Set(page.map((one) => one.key)))
            seen.set(key, (seen.get(key) ?? 0) + 1);
    const enough = Math.max(3, Math.ceil(pages.length / 2));
    for (const [index, page] of pages.entries()) {
        const gone = new Set(
            rows[index]
                .filter((one) => PAGE_NUMBER.test(one.text) || (seen.get(one.key) ?? 0) >= enough)
                .flatMap((one) => one.row),
        );
        page.drawing.runs = page.drawing.runs.filter((run) => !gone.has(run));
    }
}

export async function readPages(files: File[], o: Options, context: RunContext, wants: Wants) {
    const { file, doc } = await readPdf(files);
    const pages: ReadPage[] = [];
    const all = o.s('readText') === READ_MODES[2];
    let reader: TextReader | undefined;
    let unread = 0;
    try {
        for (let number = 1; number <= doc.numPages; number++) {
            context.signal.throwIfAborted();
            const page = await doc.getPage(number);
            const { width, height } = await pdfPageSize(doc, number);
            const drawn = await drawnOn(page);
            let runs = await textRuns(page);
            const blank = !runs.length && drawn.pictures.length + drawn.rules.length > 0;
            const scanned = readsScans(o.values) && (all || blank);
            if (scanned) {
                context.stage?.(`Reading page ${number} of ${doc.numPages}`);
                reader ??= await openReader(readLanguages(o.values), context);
                const read = await scanPage(doc, number, reader);
                runs = read.runs;
                drawn.rules.push(...read.rules);
            } else if (blank) unread += 1;
            const covers = (box: Box) => box.w * box.h > width * height * 0.85 && runs.length > 0;
            const pictures = scanned ? [] : drawn.pictures.filter((box) => !covers(box));
            const drawing = { runs, rules: drawn.rules, pictures };
            const shots = new Map<string, Blob>();
            let background: Blob | undefined;
            const shows = wants.shots && pictures.length > 0;
            if (wants.background || shows || (wants.colors && runs.length && !scanned)) {
                const most = 8000 / Math.max(width, height);
                const dpi = Math.min(shows ? PICTURE_DPI : LOOK_DPI, most * 72);
                const bare = await drawBare(doc, number, dpi, scanned);
                if (!scanned)
                    hideBoxes(
                        bare,
                        drawn.words.map(({ x, y, w, h }) => ({
                            x: x - 1,
                            y: y - 1,
                            w: w + 2,
                            h: h + 2,
                        })),
                    );
                if (wants.colors && !scanned && runs.length) {
                    const full = await drawBare(doc, number, dpi, true);
                    paintRuns(runs, bare, full);
                    full.canvas.width = 0;
                }
                if (shows)
                    for (const box of pictures)
                        shots.set(shotKey(box), await lightBlob(cutShot(bare, box)));
                if (wants.background) {
                    if (scanned) hideWords(bare, runs);
                    background = await lightBlob(bare.canvas);
                }
                bare.canvas.width = 0;
            }
            pages.push({
                number,
                width,
                height,
                scanned,
                drawing,
                zones: [],
                background,
                shots,
            });
            page.cleanup();
            context.progress(number, doc.numPages);
        }
    } finally {
        reader?.close();
    }
    if (!wants.running) dropRunning(pages);
    for (const page of pages) page.zones = laidOut(page.drawing);
    return { file, doc, pages, unread };
}

export function needWords(pages: ReadPage[], unread: number) {
    if (pages.some((page) => page.drawing.runs.length)) return;
    throw new ToolError(
        unread ? SCAN_TITLE : 'This PDF has no text',
        unread
            ? 'Its pages are pictures. Set Read text to Scanned pages too, and the words are read from them on this device.'
            : 'There is nothing to turn into a document. Choose another PDF.',
    );
}

export const unreadNote = (unread: number): [string, string][] =>
    unread
        ? [
              [
                  'Scanned pages',
                  `${unread} left out as text. Set Read text to Scanned pages too to read them`,
              ],
          ]
        : [];

const words = new Uint8ClampedArray([255, 255, 255, 255, 200, 30, 40, 255]);
console.assert(
    inkBetween(new Uint8ClampedArray(8).fill(255), words) === '#c81e28',
    'the color of words is read from the drawn page',
);
