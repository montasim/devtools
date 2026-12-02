import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    resolve: { tsconfigPaths: true, dedupe: ['hash-wasm'] },
    plugins: [
        tailwindcss(),
        tanstackStart(), // must come before react()
        // Turns the server build into the host's format (Vercel's when built there)
        nitro(),
        viteReact(),
    ],
});
