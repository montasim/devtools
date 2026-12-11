import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import { createWorker, type Worker as Tesseract } from 'tesseract.js';

import { cachedBlobs } from './model-cache';
import { recordModelUse } from './model-stats';
import { ensureModel, MODELS } from './models';

/**
 * Reading text in images: Tesseract's LSTM engine. Its worker and runtime (3.9 MB) are served from
 * this site; the English model (2.9 MB) comes from jsDelivr. All three are kept in our own cache
 * and handed to Tesseract from there, so nothing is fetched again and Settings can remove them.
 */
const ENGLISH =
    'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz';
export const OCR_FILES = [workerUrl, coreUrl, ENGLISH];

/**
 * Tesseract 7 initialises with each language's data where it means its code, so languages handed
 * over as data (rather than fetched by Tesseract) fail. Fixed in the worker it is given.
 * shortcut: tied to tesseract.js 7.0.0's built worker; when upgrading, check whether this is fixed.
 */
const BUG = 'return"string"==typeof t?t:t.data}';
async function fixedWorker(worker: Blob) {
    const code = await worker.text();
    if (!code.includes(BUG)) throw new Error('The text reader’s worker has changed; update ocr.ts');
    return new Blob([code.replace(BUG, 'return"string"==typeof t?t:t.code}')], {
        type: 'text/javascript',
    });
}

let reader: Promise<Tesseract> | null = null;
function loadReader() {
    reader ??= (async () => {
        await ensureModel('ocr');
        const [worker, core, english] = await cachedBlobs(MODELS.ocr.cache, OCR_FILES);
        // Tesseract's own errors arrive here instead of rejecting createWorker: surface them
        let fail: (e: Error) => void = () => {};
        const failed = new Promise<never>((_, reject) => (fail = reject));
        return Promise.race([
            failed,
            createWorker(
                [{ code: 'eng', data: new Uint8Array(await english.arrayBuffer()) }] as never,
                1,
                {
                    workerPath: URL.createObjectURL(await fixedWorker(worker)),
                    // "#.js": Tesseract loads a path ending in "js" as the file itself, not a folder
                    corePath: URL.createObjectURL(core) + '#.js',
                    workerBlobURL: false,
                    cacheMethod: 'none',
                    errorHandler: (e: unknown) =>
                        fail(new Error('The text reader could not start: ' + String(e))),
                },
            ),
        ]);
    })();
    reader.catch(() => (reader = null));
    return reader;
}

/** The text in the image and Tesseract's mean confidence (0–100); downloads the model if needed. */
export async function readText(image: Blob) {
    const ocr = await loadReader();
    const started = performance.now();
    const { data } = await ocr.recognize(image);
    recordModelUse('ocr', { ms: Math.round(performance.now() - started) });
    return { text: data.text.trim(), confidence: Math.round(data.confidence) };
}

export async function closeOcr() {
    const r = reader;
    reader = null;
    await r?.then((w) => w.terminate()).catch(() => {});
}
