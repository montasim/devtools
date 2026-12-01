import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, searchForWorkspaceRoot } from 'vite';

export default defineConfig({
    resolve: { tsconfigPaths: true, dedupe: ['hash-wasm'] },
    server: {
        fs: {
            allow: [
                searchForWorkspaceRoot(fileURLToPath(new URL('.', import.meta.url))),
                ...[
                    'hash',
                    'password',
                    'passphrase',
                    'password-hash',
                    'rsa-key',
                    'cert-decoder',
                ].map((tool) =>
                    fileURLToPath(new URL(`../../features/tools/${tool}`, import.meta.url)),
                ),
            ],
        },
    },
    plugins: [
        tailwindcss(),
        tanstackStart(), // must come before react()
        viteReact(),
    ],
});
