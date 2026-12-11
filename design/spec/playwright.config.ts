import { defineConfig } from '@playwright/test';

/** pnpm check:spec (rebuilt pages against the spec) · pnpm check:spec --project self (the spec alone). */
export default defineConfig({
    testDir: '.',
    outputDir: '../../test-results/spec',
    snapshotPathTemplate: '../../test-results/spec-frames/{arg}{ext}',
    updateSnapshots: 'none',
    reporter: [
        ['list'],
        ['html', { outputFolder: '../../test-results/spec-report', open: 'never' }],
    ],
    use: { baseURL: 'http://localhost:3199' },
    projects: [
        { name: 'app', testMatch: 'check.spec.ts' },
        { name: 'self', testMatch: 'self.spec.ts' },
        { name: 'components', testMatch: 'components.spec.ts' },
        { name: 'shell', testMatch: 'shell.spec.ts' },
    ],
    webServer: {
        command: 'pnpm exec vite dev --port 3199 --strictPort',
        cwd: '../..',
        url: 'http://localhost:3199',
        reuseExistingServer: false,
        // The pages compared never reach these; the server only needs them to start.
        env: {
            DATABASE_URL: 'postgres://spec:spec@127.0.0.1:1/spec',
            RESEND_API_KEY: 'spec-check',
            FROM_EMAIL: 'spec@localhost',
        },
        timeout: 120_000,
    },
});
