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
    use: { baseURL: 'http://localhost:3100' },
    projects: [
        { name: 'app', testMatch: 'check.spec.ts' },
        { name: 'self', testMatch: 'self.spec.ts' },
    ],
    webServer: {
        command: 'pnpm exec vite dev --port 3100',
        url: 'http://localhost:3100',
        reuseExistingServer: true,
        timeout: 120_000,
    },
});
