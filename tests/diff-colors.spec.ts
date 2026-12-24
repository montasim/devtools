import { readFile } from 'node:fs/promises';

import { expect, test, type Locator, type Page } from '@playwright/test';

import {
    chooseMenuItem,
    freshPage,
    inputFields,
    main,
    openTool,
    recorded,
    stubBrowser,
    taskButton,
} from './support';

const JSON_PAIR = ['{"a":1,"gone":true}', '{"a":2,"fresh":"x"}'];

const FILES = [
    { name: 'one.bin', mimeType: 'application/octet-stream', buffer: Buffer.from('abc') },
    { name: 'two.bin', mimeType: 'application/octet-stream', buffer: Buffer.from('abd') },
];

async function expectColors(area: Locator, swap = true) {
    await expect(area.locator('.text-destructive', { hasText: '− ' }).first()).toBeVisible();
    await expect(area.locator('.text-primary-text', { hasText: '+ ' }).first()).toBeVisible();
    if (swap) await expect(area.locator('mark')).toHaveText(['1', '2']);
}

async function openJsonDiff(page: Page) {
    await stubBrowser(page);
    await openTool(page, 'json-diff');
    for (const [at, text] of JSON_PAIR.entries()) {
        await inputFields(page).nth(at).click();
        await page.keyboard.insertText(text);
    }
    await expect(main(page).locator('[data-slot=diff-view]')).toBeVisible();
}

async function openFileCompare(page: Page) {
    await stubBrowser(page);
    await openTool(page, 'file-compare');
    const choosing = page.waitForEvent('filechooser');
    await main(page).getByRole('button', { name: 'Choose files' }).click();
    await (await choosing).setFiles(FILES);
    await expect(main(page)).toContainText('+ 64');
}

test('JSON diff', async ({ page }) => {
    await openJsonDiff(page);
    await expectColors(main(page).locator('[data-layout=unified]'));
});

test('file compare', async ({ page }) => {
    await openFileCompare(page);
    await expectColors(main(page), false);
});

test('the HTML report', async ({ page }) => {
    await openJsonDiff(page);
    await taskButton(page, 'Download options').click();
    const saving = page.waitForEvent('download');
    await chooseMenuItem(page, 'HTML report');
    const report = await readFile(await (await saving).path(), 'utf8');
    expect(report).toContain('<mark class="del">1</mark> → <mark class="add">2</mark>');
    expect(report).toContain('<pre class="del">− $.gone: true</pre>');
    expect(report).toContain('<pre class="add">+ $.fresh: &quot;x&quot;</pre>');
});

test('the Home card', async ({ page }) => {
    await openJsonDiff(page);
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await page.goto('/');
    await expect(page.getByText('Pick up where you left off')).toBeVisible();
    await expectColors(page.getByRole('button', { name: /^JSON diff · / }));
});

test('a shared link', async ({ page, browser }) => {
    await openJsonDiff(page);
    await taskButton(page, 'Share').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Create link' }).click();
    const link = async () => (await recorded(page)).copied.at(-1) ?? '';
    await expect.poll(link).toMatch(/^https?:\/\//);
    const other = await freshPage(browser);
    await other.goto(await link());
    await expectColors(other.locator('body'));
    await other.context().close();
    await dialog.getByRole('button', { name: 'Stop link' }).click();
});

test('an AI workspace answer', async ({ page }) => {
    await stubBrowser(page);
    await page.addInitScript(() =>
        localStorage.setItem(
            'devtools.settings',
            JSON.stringify({
                state: { changes: { 'AI workspace: Open a tool from the chat': 'Full page' } },
                version: 0,
            }),
        ),
    );
    await page.route(/huggingface\.co|hf\.co|cdn-lfs/, (route) => route.abort());
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(
        (files) => {
            const data = new DataTransfer();
            for (const [name, text] of files) data.items.add(new File([text ?? ''], name ?? ''));
            return !window.dispatchEvent(
                new DragEvent('drop', { dataTransfer: data, cancelable: true }),
            );
        },
        FILES.map((file) => [file.name, file.buffer.toString()]),
    );
    await page.getByRole('textbox', { name: 'Message' }).fill('compare two files');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Done: File compare', { exact: false })).toBeVisible();
    await expectColors(page.locator('body'), false);
});
