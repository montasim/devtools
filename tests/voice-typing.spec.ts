import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const mics = (page: Page) => ({
    home: page.locator('main').getByRole('button', { name: 'Search by voice' }),
    search: page.getByRole('dialog').getByRole('button', { name: 'Search by voice' }),
    chat: page.getByRole('button', { name: 'Speak instead' }),
});

async function openSearch(page: Page) {
    await expect(async () => {
        await page.keyboard.press('Control+Shift+P');
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
    }).toPass();
}

async function micsShown(page: Page) {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const home = await mics(page).home.count();
    await openSearch(page);
    const search = await mics(page).search.count();
    await page.keyboard.press('Escape');
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    const chat = await mics(page).chat.count();
    return { home, search, chat };
}

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test('the Voice typing setting shows and hides every microphone', async ({ page }) => {
    test.setTimeout(150_000);
    await expect
        .poll(() => micsShown(page), { message: 'on by default', timeout: 40_000 })
        .toEqual({ home: 1, search: 1, chat: 1 });
    await page.goto('/settings?section=aiws');
    await page.waitForLoadState('networkidle');
    const setting = page.getByRole('switch', { name: 'Voice typing' });
    await expect(setting).toBeChecked();
    await setting.click();
    await expect(setting).not.toBeChecked();
    await expect
        .poll(() => micsShown(page), { message: 'off', timeout: 40_000 })
        .toEqual({ home: 0, search: 0, chat: 0 });
    await page.goto('/settings?section=aiws');
    await page.waitForLoadState('networkidle');
    await page.getByRole('switch', { name: 'Voice typing' }).click();
    await expect
        .poll(() => micsShown(page), { message: 'on again', timeout: 40_000 })
        .toEqual({ home: 1, search: 1, chat: 1 });
});

for (const place of ['home', 'search', 'chat'] as const)
    test(`the ${place} microphone asks before downloading the voice model`, async ({ page }) => {
        const fetched: string[] = [];
        page.on('request', (request) => {
            if (/huggingface|hf\.co/.test(request.url())) fetched.push(request.url());
        });
        let asked = 0;
        await page.exposeFunction('micAsked', () => {
            asked += 1;
        });
        await page.addInitScript(() => {
            navigator.mediaDevices.getUserMedia = () => {
                void (window as unknown as { micAsked: () => void }).micAsked();
                return Promise.reject(new Error('no microphone in tests'));
            };
        });
        await page.goto(place === 'chat' ? '/ai' : '/');
        await page.waitForLoadState('networkidle');
        if (place === 'search') await openSearch(page);
        const dialog = page.getByRole('alertdialog');
        await expect(async () => {
            await mics(page)[place].click();
            await expect(dialog).toBeVisible({ timeout: 1000 });
        }).toPass();
        await expect(dialog).toContainText('Moonshine base');
        await expect(dialog).toContainText('about 63 MB');
        await expect(dialog.getByRole('button', { name: 'Download' })).toBeVisible();
        await dialog.getByRole('button', { name: 'Not now' }).click();
        await expect(dialog).toBeHidden();
        expect(fetched, 'nothing is fetched before the user agrees').toEqual([]);
        expect(asked, 'the microphone is not opened before the model is there').toBe(0);
    });
