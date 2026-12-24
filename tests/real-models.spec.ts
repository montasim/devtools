import { expect, test, type Page } from '@playwright/test';

import { copiedResult, inputFields, openTool, stubBrowser, tidy } from './support';

test.skip(!process.env.MODELS, 'downloads the real models (about 655 MB); run with MODELS=1');
test.describe.configure({ mode: 'serial' });

let page: Page;

test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
        baseURL: `http://localhost:${process.env.PORT ?? 3310}`,
    });
    page = await context.newPage();
    await stubBrowser(page);
});

test.afterAll(async () => {
    await page.context().close();
});

const SENTENCES = [
    'The cat sat on the mat',
    'A cat was sitting on the mat',
    'Stock prices fell sharply today',
    'Share prices dropped sharply today',
];

const PAIRS = [
    ['The cat sat on the mat', 'A cat was sitting on the mat'],
    ['Stock prices fell sharply today', 'Share prices dropped sharply today'],
];

const together = (lines: string[]) =>
    PAIRS.some((pair) => pair.every((line) => lines.includes(line)) && lines.length === 2);

function groupsOf(result: string) {
    const groups: string[][] = [];
    for (const line of result.split('\n'))
        if (line.startsWith('  ')) groups.at(-1)?.push(line.trim());
        else if (line.trim()) groups.push([]);
    return groups;
}

function pairsOf(result: string) {
    return result
        .split(/\n\s*\n/)
        .map((block) => block.split('\n').map((line) => line.replace(/^\s*\d+%\s+/, '').trim()));
}

async function typeText(text: string) {
    const field = inputFields(page).first();
    await field.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');
    await page.keyboard.insertText(text);
}

async function acceptDownload() {
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Download' }).click();
    await expect(dialog).toBeHidden({ timeout: 900_000 });
}

test('the meaning model downloads once and every meaning tool reads meaning', async () => {
    test.setTimeout(900_000);
    await openTool(page, 'group-lines-by-meaning');
    await typeText(SENTENCES.join('\n'));
    await acceptDownload();
    await expect
        .poll(async () => groupsOf(await copiedResult(page)).filter(together).length, {
            timeout: 120_000,
        })
        .toBe(2);
    await openTool(page, 'find-similar-lines');
    await typeText(SENTENCES.join('\n'));
    await expect
        .poll(async () => {
            const pairs = pairsOf(await copiedResult(page));
            return pairs.length === 2 && pairs.every(together);
        })
        .toBe(true);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await openTool(page, 'key-phrase-extractor');
    await typeText(SENTENCES.join('\n'));
    await expect
        .poll(
            async () =>
                (await copiedResult(page)).split('\n').filter((line) => /\d+%$/.test(line)).length,
        )
        .toBeGreaterThan(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('the translation model downloads once and translates on the device', async () => {
    test.setTimeout(1_800_000);
    await openTool(page, 'translator');
    await page.getByRole('radio', { name: 'Downloaded model' }).click();
    await typeText('Good morning, my friend.');
    await acceptDownload();
    await expect
        .poll(async () => tidy(await copiedResult(page)), { timeout: 300_000 })
        .toMatch(/buen|buenos|amigo/i);
});

test('the AI chat translates english to bangla with the downloaded model', async () => {
    test.setTimeout(300_000);
    await page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('devtools.settings') ?? '{}');
        const changes = {
            ...saved.state?.changes,
            'AI workspace: Open a tool from the chat': 'Full page',
        };
        localStorage.setItem(
            'devtools.settings',
            JSON.stringify({ state: { changes }, version: 0 }),
        );
    });
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await page
        .getByRole('textbox', { name: 'Message' })
        .fill('translate from english to bangla with the downloaded model "good morning"');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Done: Translator on your text')).toBeVisible({ timeout: 240_000 });
    await expect(page.getByText(/[ঀ-৿]/).last()).toBeVisible();
});

test('Settings lists both downloaded models and removes them', async () => {
    await page.goto('/settings?section=models');
    for (const [name, model] of [
        ['Meaning model', 'all-MiniLM-L6-v2'],
        ['Translation model', 'M2M100 418M'],
    ]) {
        const card = page.locator('div.group').filter({ hasText: name }).filter({ hasText: model });
        await expect(card).toBeVisible();
        await expect(card.getByText(/^\d+ MB$/)).toBeVisible();
        await expect(card.getByText(/Last used/)).toBeVisible();
        await card.getByRole('button', { name: 'Remove' }).click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
        await expect(card.getByRole('button', { name: 'Download' })).toBeVisible();
    }
});
