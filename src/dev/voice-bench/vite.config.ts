import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The speech bench's own dev server, apart from the app: pnpm bench:voice
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    // Its own pre-bundle folder: sharing the app's node_modules/.vite breaks a running app server (504 Outdated Optimize Dep)
    cacheDir: fileURLToPath(new URL('../../../node_modules/.vite-voice-bench', import.meta.url)),
    resolve: { tsconfigPaths: true },
    server: { port: 3198, strictPort: true },
    worker: { format: 'es' },
    optimizeDeps: { include: ['@huggingface/transformers'] },
});
