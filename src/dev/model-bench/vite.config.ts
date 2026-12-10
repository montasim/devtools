import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The model bench's own dev server, apart from the app: pnpm bench:models
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    resolve: { tsconfigPaths: true },
    server: { port: 3199, strictPort: true },
    worker: { format: 'es' },
});
