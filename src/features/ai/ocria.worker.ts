/// <reference lib="webworker" />
import init, { LiteParse, OcriaNano } from '@llamaindex/liteparse-wasm';

import { cachedBlobs } from './model-cache';
import { OCRIA_CACHE, OCRIA_FILES, type OcriaIn, type OcriaOut, SCRIPTS } from './ocria-files';

const post = (message: OcriaOut) => self.postMessage(message);

let ready: Promise<OcriaNano> | null = null;
/** The engine and models, from our cache (the page downloads them first). */
function load() {
    ready ??= (async () => {
        const blobs = await cachedBlobs(OCRIA_CACHE, OCRIA_FILES);
        const [wasm, det, detMeta, router, ...recs] = await Promise.all(
            blobs.map(async (b) => new Uint8Array(await b.arrayBuffer())),
        );
        await init({ module_or_path: wasm });
        const rec = (i: number) => ({
            onnx: recs[i * 3],
            charset: recs[i * 3 + 1],
            meta: recs[i * 3 + 2],
        });
        const [recLatin, recCjk, recRtl, recWorld] = SCRIPTS.map((_, i) => rec(i));
        return OcriaNano.load({ det, detMeta, router, recLatin, recCjk, recRtl, recWorld });
    })();
    ready.catch(() => (ready = null));
    return ready;
}

self.onmessage = async ({ data }: MessageEvent<OcriaIn>) => {
    try {
        const ocria = await load();
        let done = 0;
        const parser = LiteParse.withOcriaNano(
            {
                ocrEnabled: true,
                outputFormat: 'text',
                targetPages: data.pages,
                onOcrPage: () => post({ type: 'page', done: ++done }),
            },
            ocria,
        );
        try {
            const result = await parser.parse(data.pdf);
            post({
                type: 'done',
                pages: result.pages.map((p) => ({
                    page: p.pageNum,
                    text: p.text.trim(),
                    items: p.textItems.map(({ text, x, y, height }) => ({ text, x, y, height })),
                })),
            });
        } finally {
            parser.free();
        }
    } catch (e) {
        post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
    }
};
