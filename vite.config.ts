import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

const require = createRequire(import.meta.url);

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
        dedupe: ['hash-wasm'],
        // MSGReader's legacy text decoder needs these Node APIs in the browser worker.
        alias: [
            { find: /^buffer$/, replacement: require.resolve('buffer/') },
            { find: /^string_decoder$/, replacement: require.resolve('string_decoder/') },
            // Siglum's transitive browser package omits its generated WASM glue.
            {
                find: /^blake3-wasm\/browser\.js$/,
                replacement: fileURLToPath(
                    new URL('./src/features/text-files/siglum-hash.ts', import.meta.url),
                ),
            },
        ],
    },
    // jq-wasm finds its .wasm next to itself: pre-bundling would move it away
    optimizeDeps: {
        exclude: ['jq-wasm'],
        // Only lazy pages import these. Bundled at start: found mid-session instead, Vite re-bundles and
        // every open tab's next lazy page fails with "Failed to fetch dynamically imported module".
        include: [
            '@bwip-js/browser',
            '@dagrejs/dagre',
            '@dbml/core',
            '@dbml/parse',
            '@kenjiuno/msgreader',
            '@peculiar/x509',
            '@tanstack/react-virtual',
            '@xmldom/xmldom',
            '@xyflow/react',
            'cmdk',
            'docx',
            'emojilib',
            'exifr',
            'fflate',
            'graphql',
            'github-slugger',
            'hash-wasm',
            'js-beautify',
            'jsqr',
            'marked',
            'mermaid',
            'parse5',
            'postal-mime',
            'qrcode',
            'remark',
            'remark-gfm',
            'semver',
            'smol-toml',
            'sql-formatter',
            'svgo/browser',
            'terser',
            'turndown',
            'uuid',
            'xlsx',
            'xpath',
            'yaml',
        ],
    },
    plugins: [
        tailwindcss(),
        tanstackStart(), // must come before react()
        // Turns the server build into the host's format (Vercel's when built there)
        nitro(),
        viteReact(),
    ],
});
