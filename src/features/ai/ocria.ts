import type { OcriaIn, OcriaOut, ScanPage } from './ocria-files';
import { recordModelUse } from './model-stats';
import { ensureModel } from './models';

/**
 * Reads the given pages (0-based) of a PDF with OCRia-nano in a worker, so the page stays
 * responsive. Downloads the model first if needed (the caller's button named its size).
 * Returns each page by index (its text and the pieces read); onPage counts the pages read so far.
 */
export async function readPdfPages(
    pdf: Uint8Array,
    indexes: number[],
    onPage: (done: number) => void,
    signal: AbortSignal,
): Promise<Map<number, ScanPage>> {
    await ensureModel('ocria');
    signal.throwIfAborted();
    const worker = new Worker(new URL('./ocria.worker.ts', import.meta.url), { type: 'module' });
    const started = performance.now();
    try {
        const pages = await new Promise<Map<number, ScanPage>>((resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
            worker.onerror = (e) =>
                reject(new Error(e.message || 'The document reader could not start'));
            worker.onmessage = ({ data }: MessageEvent<OcriaOut>) => {
                if (data.type === 'page') onPage(data.done);
                else if (data.type === 'error') reject(new Error(data.message));
                else resolve(new Map(data.pages.map(({ page, ...read }) => [page - 1, read])));
            };
            const message: OcriaIn = { pdf, pages: indexes.map((i) => i + 1).join(',') };
            worker.postMessage(message, [pdf.buffer]);
        });
        recordModelUse('ocria', { ms: Math.round(performance.now() - started) });
        return pages;
    } finally {
        worker.terminate();
    }
}
