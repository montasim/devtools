import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The model bench's own dev server, apart from the app: pnpm bench:models
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    // Its own pre-bundle folder: sharing the app's node_modules/.vite breaks a running app server (504 Outdated Optimize Dep)
    cacheDir: fileURLToPath(new URL('../../../node_modules/.vite-model-bench', import.meta.url)),
    resolve: { tsconfigPaths: true },
    server: { port: 3199, strictPort: true },
    worker: { format: 'es' },
    // Found only when a worker starts: optimizing it then reloads the page mid-run
    optimizeDeps: { include: ['@huggingface/transformers'] },
});
