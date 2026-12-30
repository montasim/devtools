import { defineConfig } from '@playwright/test';

const DEV = process.env.PORT;
const PORT = Number(DEV ?? 3310);

export default defineConfig({
    testDir: 'tests',
    timeout: 90_000,
    expect: { timeout: 10_000 },
    fullyParallel: true,
    workers: 4,
    reporter: [['list'], ['json', { outputFile: 'test-results/text-tools.json' }]],
    use: {
        baseURL: `http://localhost:${PORT}`,
        channel: 'msedge',
        viewport: { width: 1440, height: 900 },
        acceptDownloads: true,
        trace: 'retain-on-failure',
    },
    webServer: {
        env: {
            VITE_GOOGLE_CLIENT_ID: 'test.apps.googleusercontent.com',
            ...(process.env.ONLINE
                ? { OPENROUTER_API_KEY: 'stand-in', OPENROUTER_URL: 'http://localhost:3399' }
                : {}),
        },
        command: DEV
            ? `pnpm exec vite dev --port ${PORT} --strictPort`
            : `pnpm build && pnpm exec vite preview --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: Boolean(DEV),
        timeout: 300_000,
    },
});
