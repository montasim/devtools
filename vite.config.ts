import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { nitro } from 'nitro/vite';
import { defineConfig, loadEnv, normalizePath, type Plugin } from 'vite';

import { LOCAL_DATABASE, LOCAL_MAIL, startLocalDatabase } from './scripts/local-services.mjs';

const SECURITY = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Content-Security-Policy': "frame-ancestors 'self'",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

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

export default defineConfig(async ({ mode, command, isPreview }) => {
    Object.assign(process.env, loadEnv(mode, process.cwd(), ''), { ...process.env });
    if (command === 'serve' || isPreview) {
        Object.assign(process.env, { DATABASE_URL: LOCAL_DATABASE, MAIL_FILE: LOCAL_MAIL });
        await startLocalDatabase();
    }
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
        optimizeDeps: { exclude: ['@jsquash/avif', '@electric-sql/pglite'] },
        worker: { format: 'es' as const },
        ssr: { noExternal: ['@hugeicons/react'] },
        plugins: [
            motionIcons,
            tailwindcss(),
            tanstackStart(),
            nitro({ routeRules: { '/**': { headers: SECURITY } } }),
            viteReact(),
        ],
    };
});
