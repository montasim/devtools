import { expect, test, type Page } from '@playwright/test';

import { inputFields, modelRuns, openTool, stubBrowser } from './support';

type Row = {
    daysAgo: number;
    hour: number;
    place: string;
    runs: number;
    tokens: number;
    ms: number;
};

const MEANING = 'all-MiniLM-L6-v2';

async function seedRuns(page: Page, model: string, rows: Row[]) {
    await page.evaluate(
        async ({ name, list }) => {
            const opening = indexedDB.open('devtools-model-runs', 1);
            opening.onupgradeneeded = () =>
                opening.result.createObjectStore('hours', { keyPath: ['model', 'hour', 'place'] });
            await new Promise((done) => (opening.onsuccess = done));
            const change = opening.result.transaction('hours', 'readwrite');
            for (const row of list) {
                const at = new Date();
                at.setDate(at.getDate() - row.daysAgo);
                at.setHours(row.hour, 0, 0, 0);
                change.objectStore('hours').put({
                    model: name,
                    hour: at.getTime(),
                    place: row.place,
                    runs: row.runs,
                    tokens: row.tokens,
                    ms: row.ms,
                    fastest: 9,
                    slowest: 210,
                });
            }
            await new Promise((done) => (change.oncomplete = done));
            opening.result.close();
        },
        { name: model, list: rows },
    );
}

const openStats = async (page: Page, model = MEANING) => {
    await page.goto(`/settings/usage?model=${model}`);
    await page.waitForLoadState('networkidle');
};

const tile = (page: Page, label: string) =>
    page.getByText(label, { exact: true }).locator('xpath=..');

const HISTORY: Row[] = [
    { daysAgo: 1, hour: 10, place: 'Search', runs: 6, tokens: 600, ms: 600 },
    { daysAgo: 2, hour: 9, place: 'find-similar-lines', runs: 2, tokens: 200, ms: 200 },
    { daysAgo: 10, hour: 9, place: 'AI workspace', runs: 4, tokens: 400, ms: 4200 },
    { daysAgo: 60, hour: 9, place: 'Search', runs: 8, tokens: 800, ms: 800 },
];

test.describe('Settings: Model stats', () => {
    test.beforeEach(async ({ page }) => {
        await stubBrowser(page);
    });

    test('every model card opens its own stats, which start at none', async ({ page }) => {
        await page.goto('/settings/models');
        await page.waitForLoadState('networkidle');
        await expect(page.getByRole('button', { name: /^Stats for / })).toHaveCount(10);
        await page.getByRole('button', { name: 'Stats for Face finder' }).click();
        await expect(page).toHaveURL(/\/settings\/usage\?model=face-finder/);
        await expect(page.getByText('Nothing counted yet')).toBeVisible();
        await expect(page.getByText(/^Used by Blur & redact, Redact PDF\./)).toBeVisible();
        await expect(page.getByRole('button', { name: 'Reset counts' })).toHaveCount(0);
        await page.getByRole('button', { name: 'AI models', exact: true }).last().click();
        await expect(page).toHaveURL(/\/settings\/models|section=models/);
    });

    test('totals, places and the busiest hour follow the period', async ({ page }) => {
        await openStats(page);
        await seedRuns(page, MEANING, HISTORY);
        await openStats(page);
        await expect(tile(page, 'Runs')).toContainText('12');
        await expect(tile(page, 'Runs')).toContainText('None in the 30 days before');
        await expect(tile(page, 'Tokens')).toContainText('1,200');
        await expect(tile(page, 'Time working')).toContainText('5 s');
        await expect(tile(page, 'Average run')).toContainText('417 ms');
        await expect(tile(page, 'Average run')).toContainText('Fastest 9 ms · slowest 210 ms');
        await expect(page.getByRole('meter', { name: 'Search' })).toHaveAttribute(
            'aria-valuenow',
            '50',
        );
        await page.getByRole('radio', { name: '7 days' }).click();
        await expect(tile(page, 'Runs')).toContainText('8');
        await expect(tile(page, 'Runs')).toContainText('+100% on the 7 days before');
        await expect(page.getByRole('meter', { name: 'Find similar lines' })).toHaveAttribute(
            'aria-valuenow',
            '25',
        );
        await expect(page.getByText(/^Busiest: \w{3} 10:00$/)).toBeVisible();
        await page.getByRole('radio', { name: 'All time' }).click();
        await expect(tile(page, 'Runs')).toContainText('20');
        await expect(tile(page, 'Runs')).toContainText(/Since \d+ \w+ \d{4}/);
    });

    test('a period with no runs says so', async ({ page }) => {
        await openStats(page);
        await seedRuns(page, MEANING, HISTORY.slice(3));
        await openStats(page);
        await expect(page.getByText('No runs in this period')).toHaveCount(3);
        await expect(tile(page, 'Average run')).toContainText('—');
    });

    test('image models have no tokens, and Reset clears only that model', async ({ page }) => {
        await openStats(page, 'modnet');
        await seedRuns(page, 'modnet', HISTORY.slice(0, 1));
        await seedRuns(page, MEANING, HISTORY);
        await openStats(page, 'modnet');
        await expect(tile(page, 'Runs')).toContainText('6');
        await expect(page.getByText('Tokens', { exact: true })).toHaveCount(0);
        await page.getByRole('button', { name: 'Reset counts' }).click();
        const dialog = page.getByRole('alertdialog');
        await expect(dialog).toContainText('Reset the counts for Background remover?');
        await dialog.getByRole('button', { name: 'Reset counts' }).click();
        await expect(page.getByText('Nothing counted yet')).toBeVisible();
        await openStats(page);
        await expect(tile(page, 'Runs')).toContainText('12');
    });

    test('nothing overflows on a phone', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 800 });
        await openStats(page);
        await seedRuns(page, MEANING, HISTORY);
        await openStats(page);
        await expect(tile(page, 'Runs')).toBeVisible();
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
        ).toBeLessThanOrEqual(0);
    });

    test('a real run is counted once, with its tool, and none of its text', async ({ page }) => {
        test.skip(!process.env.MODELS, 'downloads the meaning model (23 MB); run with MODELS=1');
        test.setTimeout(240_000);
        await openTool(page, 'find-similar-lines');
        const field = inputFields(page).first();
        await field.click();
        await page.keyboard.insertText('The cat sat on the mat\nA cat was sitting on the mat');
        await page.getByRole('alertdialog').getByRole('button', { name: 'Download' }).click();
        await expect(page.getByText(/\d+%\s+The cat sat on the mat/).first()).toBeVisible({
            timeout: 180_000,
        });
        await openStats(page);
        await expect(page.getByRole('meter', { name: 'Find similar lines' })).toBeVisible();
        const rows = await modelRuns(page);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ model: MEANING, place: 'find-similar-lines', runs: 1 });
        expect(rows[0]?.tokens).toBe(17);
        expect(rows[0]?.ms).toBeGreaterThan(0);
        expect(JSON.stringify(rows)).not.toContain('cat');
    });
});
