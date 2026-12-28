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
    await page.goto('/library');
    await until(page, async () => {
        await page
            .getByRole('combobox', { name: 'Search everything' })
            .fill('tidy up my writing please');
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
        'Face matcher',
        'Text reader',
        'Background remover',
        'Depth reader',
        'Image upscaler',
        'Image analyzer',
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

test('Download all fetches the models one by one and carries on after a failure', async ({
    page,
}) => {
    await stubBrowser(page);
    await page
        .context()
        .route(/huggingface\.co|storage\.googleapis\.com|jsdelivr\.net/, (route) => route.abort());
    await page.goto('/settings?section=models');
    await page.waitForLoadState('networkidle');
    const all = page.getByRole('button', { name: 'Download all · 885 MB' });
    await page.evaluate(() => {
        const seen = new Set<string>();
        Object.assign(window, { seenSteps: seen, mostAtOnce: 0 });
        new MutationObserver(() => {
            const text = document.body.innerText;
            const step = /Downloading (\d+) of 11/.exec(text);
            if (step) seen.add(step[1]);
            const busy = text.split('\n').filter((line) => line.trim() === 'Downloading').length;
            const state = window as unknown as { mostAtOnce: number };
            state.mostAtOnce = Math.max(state.mostAtOnce, busy);
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await all.click();
    await expect(page.getByRole('button', { name: /^Downloading \d+ of 11$/ })).toBeDisabled();
    await expect(all, 'the button comes back for what is missing').toBeEnabled({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(11);
    const run = await page.evaluate(() => {
        const state = window as unknown as { seenSteps: Set<string>; mostAtOnce: number };
        return { steps: [...state.seenSteps], atOnce: state.mostAtOnce };
    });
    expect(run).toEqual({
        steps: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'],
        atOnce: 1,
    });
});

test('Download all keeps going while you visit another page', async ({ page }) => {
    await stubBrowser(page);
    await page
        .context()
        .route(/huggingface\.co|storage\.googleapis\.com|jsdelivr\.net/, async (route) => {
            await new Promise((wait) => setTimeout(wait, 1500));
            await route.abort();
        });
    await page.goto('/settings?section=models');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => Object.assign(window, { samePage: true }));
    await page.getByRole('button', { name: 'Download all · 885 MB' }).click();
    await expect(page.getByRole('button', { name: 'Downloading 1 of 11' })).toBeVisible();
    await page.locator('a[href="/"]').first().click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await page.waitForTimeout(4000);
    await page.goBack();
    await expect(
        page.getByRole('button', { name: /^Downloading (?:[2-9]|1[01]) of 11$/ }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(11, {
        timeout: 60_000,
    });
    expect(await page.evaluate(() => 'samePage' in window), 'the page never reloaded').toBe(true);
});

test('a refused download is not called a lost connection', async ({ page }) => {
    await stubBrowser(page);
    let answer: 'refuse' | 'offline' = 'refuse';
    await page
        .context()
        .route(/huggingface\.co|hf\.co|cdn-lfs/, (route) =>
            answer === 'refuse' ? route.fulfill({ status: 403, body: 'no' }) : route.abort(),
        );
    await openTool(page, 'group-lines-by-meaning');
    await inputFields(page).first().click();
    await page.keyboard.insertText('apples\nbananas\ncars\ntrucks');
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Download' }).click();
    await expect(dialog).toContainText(
        'A file this tool needs couldn’t be downloaded. Try again in a few minutes. Nothing was lost.',
        { timeout: 30_000 },
    );
    await expect(dialog).not.toContainText(/connection|https?:/);
    answer = 'offline';
    await page.context().setOffline(true);
    await dialog.getByRole('button', { name: 'Try again' }).click();
    await expect(dialog).toContainText(
        'The internet connection dropped. Check it and try again. Nothing was lost.',
        { timeout: 30_000 },
    );
});
