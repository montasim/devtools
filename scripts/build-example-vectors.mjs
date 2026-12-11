/**
 * Embeds the AI Workspace's example requests once, here, so the browser doesn't on first use.
 * Writes public/ai/example-vectors.bin: the SHA-256 of what the browser would embed (32 bytes),
 * the int8 scale (float32), the row count (uint32), then 384 int8 values per example. The worker
 * uses it when the digest matches its own list, else embeds the examples itself as before.
 * Run after changing src/features/ai/request-examples.json: node scripts/build-example-vectors.mjs
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { pipeline } from '@huggingface/transformers';

const MODEL = /SEARCH_MODEL = '([^']+)'/.exec(
    readFileSync('src/features/ai/search-model.ts', 'utf8'),
)[1];
const DIM = 384;
// As the browser's worker batches them (embed.worker.ts): padding changes the vectors slightly
const BATCH = 32;
const examples = JSON.parse(readFileSync('src/features/ai/request-examples.json', 'utf8'));
// The same items, in the same order, as prepareExamples sends the worker
const items = Object.entries(examples).flatMap(([id, target]) =>
    target.examples.map((text) => ({ id, text })),
);
const digest = createHash('sha256')
    .update(MODEL + JSON.stringify(items))
    .digest();

const extractor = await pipeline('feature-extraction', MODEL, { dtype: 'q8' });
const vectors = new Float32Array(items.length * DIM);
for (let i = 0; i < items.length; i += BATCH) {
    const out = await extractor(
        items.slice(i, i + BATCH).map((x) => x.text),
        { pooling: 'mean', normalize: true },
    );
    vectors.set(out.data, i * DIM);
    process.stdout.write(`\r${Math.min(i + BATCH, items.length)} / ${items.length}`);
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
writeFileSync('public/ai/example-vectors.bin', Buffer.concat([head, body]));
console.log(`\n${items.length} examples, ${((40 + body.length) / 1e6).toFixed(1)} MB`);
