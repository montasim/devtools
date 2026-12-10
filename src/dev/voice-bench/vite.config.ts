import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The speech bench's own dev server, apart from the app: pnpm bench:voice
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    resolve: { tsconfigPaths: true },
    server: { port: 3198, strictPort: true },
    worker: { format: 'es' },
    optimizeDeps: { include: ['@huggingface/transformers'] },
});
