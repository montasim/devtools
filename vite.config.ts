import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    resolve: { tsconfigPaths: true, dedupe: ['hash-wasm'] },
    // jq-wasm finds its .wasm next to itself: pre-bundling would move it away
    optimizeDeps: {
        exclude: ['jq-wasm'],
        // Only lazy pages import these. Bundled at start: found mid-session instead, Vite re-bundles and
        // every open tab's next lazy page fails with "Failed to fetch dynamically imported module".
        include: [
            '@tanstack/react-virtual',
            'cmdk',
            'docx',
            'emojilib',
            'exifr',
            'graphql',
            'hash-wasm',
            'js-beautify',
            'jsqr',
            'marked',
            'qrcode',
            'semver',
            'smol-toml',
            'sql-formatter',
            'terser',
            'uuid',
            'xlsx',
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
