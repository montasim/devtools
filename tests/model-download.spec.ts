import { expect, test, type Page } from '@playwright/test';

import { inputFields, openTool, stubBrowser } from './support';

async function slowBrokenModels(page: Page) {
    await stubBrowser(page);
    await page.route(/huggingface\.co|hf\.co|cdn-lfs/, async (route) => {
        await new Promise((wait) => setTimeout(wait, 2500));
        await route.fulfill({ status: 200, contentType: 'application/json', body: 'not a model' });
    });
}

async function watchDownload(page: Page, title: RegExp) {
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Download' }).click();
    await expect(dialog, 'the dialog stays open and shows the download').toBeVisible();
    await expect(dialog.getByRole('heading')).toHaveText(title);
    await expect(dialog.getByRole('progressbar')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Hide' })).toBeVisible();
    await expect(dialog.getByRole('heading'), 'a failure is shown, not left hanging').toHaveText(
        'The download didn’t finish',
        { timeout: 30_000 },
    );
    await expect(dialog.getByRole('button', { name: 'Try again' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Not now' }).click();
    await expect(dialog).toBeHidden();
}

async function until(page: Page, act: () => Promise<void>) {
    await page.waitForLoadState('networkidle');
    await expect(async () => {
        await act();
        await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 1000 });
    }).toPass();
}

test('voice typing shows its download, then what went wrong', async ({ page }) => {
    await slowBrokenModels(page);
    await page.goto('/ai');
    await until(page, () => page.getByRole('button', { name: 'Speak instead' }).click());
    await watchDownload(page, /Downloading the voice typing model/);
});

test('search by meaning shows its download, then what went wrong', async ({ page }) => {
    await slowBrokenModels(page);
    await page.goto('/');
    await until(page, async () => {
        if (!(await page.getByRole('dialog').isVisible())) await page.keyboard.press('Control+k');
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
        await page.getByRole('dialog').getByRole('combobox').fill('tidy up my writing please');
        await page.getByRole('option', { name: /^Search by meaning/ }).click();
    });
    await watchDownload(page, /Downloading the meaning model/);
});

test('a text tool shows its model download, then what went wrong', async ({ page }) => {
    await slowBrokenModels(page);
    await openTool(page, 'group-lines-by-meaning');
    await inputFields(page).first().click();
    await page.keyboard.insertText('apples\nbananas\ncars\ntrucks');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await watchDownload(page, /Downloading the meaning model/);
});

test('Settings lists every model and downloads one with progress', async ({ page }) => {
    await slowBrokenModels(page);
    await page.goto('/settings?section=models');
    await page.waitForLoadState('networkidle');
    for (const name of [
        'Meaning model',
        'Face finder',
        'Text reader',
        'Background remover',
        'Depth reader',
        'Image upscaler',
        'Voice typing model',
        'Speech model',
        'Translation model',
    ])
        await expect(page.getByText(name, { exact: true })).toBeVisible();
    const card = page
        .locator('div', { has: page.getByText('Voice typing model', { exact: true }) })
        .last();
    await expect(card.getByText('Not downloaded')).toBeVisible();
    await card.getByRole('button', { name: 'Download' }).click();
    await expect(card.getByText('Downloading', { exact: true })).toBeVisible();
    await expect(card.getByRole('progressbar')).toBeVisible();
    await expect(card.getByRole('alert'), 'a failure is shown in the card').toContainText(
        'The download didn’t finish',
        { timeout: 30_000 },
    );
    await expect(card.getByRole('button', { name: 'Try again' })).toBeVisible();
});
