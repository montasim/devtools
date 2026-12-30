import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { env, pipeline } from '@huggingface/transformers';
import { build } from 'vite';

const here = process.argv.find((part) => part.startsWith('--models='))?.slice(9);
if (here) {
    env.allowRemoteModels = false;
    env.localModelPath = here;
}

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const made = new URL('../node_modules/.meaning-vectors/', import.meta.url);
await build({
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    resolve: { alias: { '@': at('../src') } },
    build: {
        ssr: true,
        outDir: fileURLToPath(made),
        rollupOptions: {
            input: {
                catalog: at('../src/lib/catalog.ts'),
                index: at('../src/lib/meaning-index.ts'),
            },
            output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' },
        },
    },
});
const { meaningTexts } = await import(new URL('catalog.mjs', made));
const { hashOf, packVector } = await import(new URL('index.mjs', made));

const file = at('../src/data/meaning-vectors.json');
const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const texts = meaningTexts().map((item) => item.text);
const missing = texts.filter((text) => !before[hashOf(text)]);
const model = missing.length
    ? await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' })
    : undefined;
const vectors = {};
for (const text of texts) {
    const key = hashOf(text);
    vectors[key] =
        before[key] ?? packVector((await model(text, { pooling: 'mean', normalize: true })).data);
}
writeFileSync(file, `${JSON.stringify(vectors, null, 4)}\n`);
console.log(`${texts.length} tools ready for search by meaning, ${missing.length} of them new.`);
process.exit(0);
