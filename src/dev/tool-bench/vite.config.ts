import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The tool-routing bench's own dev server: pnpm bench:tools. Same port as the model bench, so the
// MiniLM model already downloaded there (same origin) is reused.
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    // Its own pre-bundle folder: sharing the app's node_modules/.vite breaks a running app server
    cacheDir: fileURLToPath(new URL('../../../node_modules/.vite-tool-bench', import.meta.url)),
    resolve: { tsconfigPaths: true },
    server: { port: 3199, strictPort: true },
    worker: { format: 'es' },
    // The endpoint lists reach TanStack Start's server packages, which only the app's plugin resolves
    optimizeDeps: {
        include: ['@huggingface/transformers'],
        exclude: [
            '@tanstack/react-start',
            '@tanstack/start-server-core',
            '@tanstack/react-start-server',
            '@tanstack/start-client-core',
        ],
    },
});
