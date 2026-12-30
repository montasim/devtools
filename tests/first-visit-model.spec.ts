import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const MODEL = /huggingface\.co\/.*all-MiniLM/;
const STARTS_WITHIN = 8000;

async function asPerson(page: Page, storage: Record<string, string> = {}, saveData = false) {
    await stubBrowser(page);
    await page.addInitScript(
        ({ kept, saving }) => {
            Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
            if (saving)
                Object.defineProperty(Navigator.prototype, 'connection', {
                    get: () => ({ saveData: true }),
                });
            for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, value);
        },
        { kept: storage, saving: saveData },
    );
}

const heroSearch = (page: Page) => page.getByRole('combobox', { name: 'Search tools' });

test('the first visit fetches the model without a question, and a failure stays quiet', async ({
    page,
}) => {
    test.skip(Boolean(process.env.MODELS), 'the model really downloads with MODELS=1');
    await asPerson(page);
    const asked = page.waitForRequest(MODEL, { timeout: 60_000 });
    await page.goto('/');
    await asked;
    await page.waitForTimeout(2000);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await heroSearch(page).fill('tidy up my writing please');
    await expect(page.getByRole('option', { name: /^Search by meaning/ })).toBeVisible();
});

const settings = (changes: Record<string, unknown>) => ({
    'devtools.settings': JSON.stringify({ state: { changes }, version: 0 }),
});

for (const [why, storage, saving] of [
    ['it was removed', { 'devtools.meaning-removed': '1' }, false],
    [
        'it is turned off',
        settings({ 'AI models: Download search by meaning on the first visit': false }),
        false,
    ],
    ['the browser saves data', {}, true],
] as [string, Record<string, string>, boolean][])
    test(`the model is not fetched when ${why}`, async ({ page }) => {
        await asPerson(page, storage, saving);
        const seen: string[] = [];
        page.on('request', (request) => {
            if (MODEL.test(request.url())) seen.push(request.url());
        });
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(STARTS_WITHIN);
        expect(seen).toEqual([]);
    });

test.describe('with the real model', () => {
    test.skip(!process.env.MODELS, 'downloads the meaning model (23 MB); run with MODELS=1');

    test('it is kept, leads search and the chat, and is not downloaded again', async ({ page }) => {
        test.setTimeout(400_000);
        await asPerson(page);
        let downloads = 0;
        const sent: string[] = [];
        page.on('request', (request) => {
            if (request.method() === 'POST' && /sideways/.test(request.postData() ?? ''))
                sent.push(request.url());
        });
        const began = Date.now();
        page.on('requestfinished', (request) => {
            if (!/\.onnx/.test(request.url())) return;
            void request.sizes().then(async ({ responseBodySize }) => {
                const status = (await request.response())?.status();
                console.log(
                    request.method(),
                    status,
                    responseBodySize,
                    request.headers().range ?? '',
                    new URL(request.url()).host,
                    `${Date.now() - began} ms`,
                );
                if (responseBodySize > 1e6) downloads += 1;
            });
        });
        await page.goto('/');
        await heroSearch(page).fill('my photo is sideways');
        const best = page.locator('[cmdk-item][data-value="best image-rotator"]');
        await expect(best).toBeVisible({ timeout: 300_000 });
        console.log('first visit ready after', Date.now() - began, 'ms');
        expect(downloads).toBe(1);

        await heroSearch(page).fill('');
        await heroSearch(page).pressSequentially('my photo is sideways', { delay: 60 });
        await expect(best).toBeVisible();
        await expect(best, 'Enter opens the first match').toHaveAttribute('data-selected', 'true');
        await page.waitForTimeout(500);
        await page.keyboard.press('ArrowDown');
        await expect(best, 'the arrow keys still move').toHaveAttribute('data-selected', 'false');

        const requests = JSON.parse(readFileSync('tests/requests/unseen/english.json', 'utf8')) as [
            string[],
            string,
        ][];
        const sample = requests.filter((_, at) => at % 10 === 0);
        let first = 0;
        let three = 0;
        const times: number[] = [];
        for (const [ids, ask] of sample) {
            const typedAt = Date.now();
            await heroSearch(page).fill(ask);
            const items = page.locator('[cmdk-item]:not([data-disabled=true])');
            await page.waitForTimeout(400);
            const found = await items.evaluateAll((list) =>
                list
                    .slice(0, 3)
                    .map((item) => (item.getAttribute('data-value') ?? '').replace('best ', '')),
            );
            times.push(Date.now() - typedAt);
            if (ids.includes(found[0] ?? '')) first += 1;
            if (found.some((id) => ids.includes(id))) three += 1;
        }
        console.log(`in the page: first ${first}, top three ${three} of ${sample.length}`);
        expect(three / sample.length).toBeGreaterThan(0.75);

        for (const ask of ['hello there', 'who are you', 'asdf qwer zxcv', 'thank you so much']) {
            await heroSearch(page).fill(ask);
            await page.waitForTimeout(400);
            console.log(ask, '→', await page.locator('[data-value^="best "]').count(), 'best');
        }

        const again = Date.now();
        await page.goto('/ai');
        const box = page.getByRole('textbox', { name: 'Message' });
        await expect(async () => {
            await box.fill('shout this at everyone: good morning');
            await page.getByRole('button', { name: 'Send' }).click({ timeout: 1000 });
            await expect(page.getByText('GOOD MORNING').first()).toBeVisible({ timeout: 8000 });
        }).toPass({ timeout: 60_000 });
        console.log('chat answered', Date.now() - again, 'ms after opening');
        for (const [ask, names, tool] of [
            ['it is too big to email', ['report.pdf'], 'Compress PDF'],
            ['merge these', ['a.pdf', 'b.pdf'], 'Merge PDF'],
        ] as const) {
            await page.getByRole('button', { name: 'New chat' }).first().click();
            await page.evaluate((list) => {
                const data = new DataTransfer();
                for (const name of list)
                    data.items.add(new File(['%PDF-1.4'], name, { type: 'application/pdf' }));
                window.dispatchEvent(
                    new DragEvent('drop', { dataTransfer: data, cancelable: true }),
                );
            }, names);
            for (const name of names)
                await expect(page.getByText(name, { exact: true })).toBeVisible();
            await box.fill(ask);
            await page.getByRole('button', { name: 'Send' }).click();
            await expect(page.locator('main').getByText(tool).first()).toBeVisible();
        }
        expect(downloads, 'kept on the device').toBe(1);
        expect(sent, 'the request stays on the device').toEqual([]);
    });
});
