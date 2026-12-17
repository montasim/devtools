import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    Object.assign(process.env, loadEnv(mode, process.cwd(), ''), { ...process.env });
    return {
        resolve: { tsconfigPaths: true },
        plugins: [tailwindcss(), tanstackStart(), viteReact()],
    };
});
