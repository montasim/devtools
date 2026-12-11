/**
 * Embeds what search by meaning compares against (the ⌘K catalogue and the AI Workspace's example
 * requests) once, here, so the browser can search as soon as the model is downloaded instead of
 * preparing them on first use. Writes public/ai/<name>.bin: the SHA-256 of the list the browser
 * would embed (32 bytes), the int8 scale (float32), the row count (uint32), then 384 int8 values
 * per row. The worker uses a file when its digest matches its own list, else embeds the list itself.
 * A list whose file is already current is skipped without loading the model.
 * Run: node scripts/build-search-vectors.mjs (also part of npm run build).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const MODEL = /SEARCH_MODEL = '([^']+)'/.exec(
    readFileSync('src/features/ai/search-model.ts', 'utf8'),
)[1];
const DIM = 384;
// As the browser's worker batches them (embed.worker.ts): padding changes the vectors slightly
const BATCH = 32;

async function catalogue() {
    const server = await createServer({
        configFile: false,
        logLevel: 'silent',
        appType: 'custom',
        server: { middlewareMode: true, hmr: false },
        resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    });
    try {
        const m = await server.ssrLoadModule('/src/features/ai/catalogue-items.ts');
        return m.catalogueSearchItems();
    } finally {
        await server.close();
    }
}
function examples() {
    const all = JSON.parse(readFileSync('src/features/ai/request-examples.json', 'utf8'));
    // The same items, in the same order, as prepareExamples sends the worker
    return Object.entries(all).flatMap(([id, target]) =>
        target.examples.map((text) => ({ id, text })),
    );
}

let extractor;
async function write(name, items) {
    const file = `public/ai/${name}.bin`;
    const digest = createHash('sha256')
        .update(MODEL + JSON.stringify(items))
        .digest();
    if (existsSync(file) && readFileSync(file).subarray(0, 32).equals(digest))
        return console.log(`${name}: current`);
    if (!extractor) {
        const { pipeline } = await import('@huggingface/transformers');
        extractor = await pipeline('feature-extraction', MODEL, { dtype: 'q8' });
    }
    const vectors = new Float32Array(items.length * DIM);
    for (let i = 0; i < items.length; i += BATCH) {
        const out = await extractor(
            items.slice(i, i + BATCH).map((x) => x.text),
            { pooling: 'mean', normalize: true },
        );
        vectors.set(out.data, i * DIM);
    }
    let max = 0;
    for (const v of vectors) max = Math.max(max, Math.abs(v));
    const scale = max / 127;
    const head = Buffer.alloc(40);
    digest.copy(head, 0);
    head.writeFloatLE(scale, 32);
    head.writeUInt32LE(items.length, 36);
    const body = Buffer.from(Int8Array.from(vectors, (v) => Math.round(v / scale)).buffer);
    mkdirSync('public/ai', { recursive: true });
    writeFileSync(file, Buffer.concat([head, body]));
    console.log(`${name}: ${items.length} rows, ${((40 + body.length) / 1e6).toFixed(1)} MB`);
}

await write('search-index', await catalogue());
await write('examples-index', examples());
