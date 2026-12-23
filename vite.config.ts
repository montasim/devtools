import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, normalizePath, type Plugin } from 'vite';

const motionIcon = normalizePath(
    fileURLToPath(new URL('./src/components/ui/motion-icon.tsx', import.meta.url)),
);

const motionIcons: Plugin = {
    name: 'motion-icons',
    enforce: 'pre',
    resolveId(source, importer) {
        if (source !== '@hugeicons/react' || !importer) return null;
        const from = normalizePath(importer.split('?')[0]);
        return from === motionIcon || from.includes('/node_modules/') ? null : motionIcon;
    },
};

export default defineConfig(({ mode }) => {
    Object.assign(process.env, loadEnv(mode, process.cwd(), ''), { ...process.env });
    return {
        resolve: {
            tsconfigPaths: true,
            alias: [
                {
                    find: /^blake3-wasm\/browser\.js$/,
                    replacement: fileURLToPath(new URL('./src/lib/no-blake3.ts', import.meta.url)),
                },
            ],
        },
        optimizeDeps: { exclude: ['@jsquash/avif'] },
        worker: { format: 'es' as const },
        ssr: { noExternal: ['@hugeicons/react'] },
        plugins: [motionIcons, tailwindcss(), tanstackStart(), viteReact()],
    };
});
