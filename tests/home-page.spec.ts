import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

async function openHome(page: Page) {
    await stubBrowser(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Quick actions' })).toBeVisible({
        timeout: 30_000,
    });
    await page.waitForLoadState('networkidle');
}

const pasteText = (page: Page, text: string) =>
    page.evaluate((value) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', value);
        document.body.dispatchEvent(
            new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
        );
    }, text);

test('pasted JSON is offered to the tools that open JSON and arrives there', async ({ page }) => {
    await openHome(page);
    await expect(async () => {
        await pasteText(page, '{"city":"Dhaka"}');
        await expect(page.getByText(/^pasted\.json/)).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.getByRole('option', { name: /JSON studio/i }).click();
    await expect(page).toHaveURL(/\/tools\/json-studio$/);
    await expect(page.locator('textarea').first()).toHaveValue(/Dhaka/);
});

test('dropped text files fill their tools', async ({ page }) => {
    for (const [name, type, option, text] of [
        ['people.csv', 'text/csv', /^CSV to JSON/i, 'id,name\n1,Ada'],
        ['notes.txt', 'text/plain', /^Text cleaner/i, 'Hello  there'],
    ] as const) {
        await openHome(page);
        await expect(async () => {
            await page.evaluate(
                ([file, kind, body]) => {
                    const dataTransfer = new DataTransfer();
                    dataTransfer.items.add(new File([body], file, { type: kind }));
                    window.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true }));
                },
                [name, type, text] as const,
            );
            await expect(page.getByRole('option', { name: option })).toBeVisible({ timeout: 1000 });
        }).toPass();
        await page.getByRole('option', { name: option }).click();
        await expect(page.locator('textarea').first()).toHaveValue(text);
    }
});

test('the drop card has its two buttons and no row of format labels', async ({ page }) => {
    await openHome(page);
    const card = page.locator('[data-slot=drop-card]');
    await expect(card.getByRole('button')).toHaveCount(2);
    await expect(card.getByRole('listitem')).toHaveCount(0);
});

test('pasting into the search box types there', async ({ page }) => {
    await openHome(page);
    const search = page.getByPlaceholder(/^Search \d+ tools/);
    await search.focus();
    await search.evaluate((input) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', 'merge');
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true }));
    });
    await expect(page.getByText(/pasted\./)).toHaveCount(0);
});

test('Your toolkit shows the starred tools', async ({ page }) => {
    await page.addInitScript(() =>
        localStorage.setItem(
            'devtools.lists',
            JSON.stringify({
                state: { lists: { 'favourite-tools': ['regex-tester', 'gone-tool'] } },
                version: 0,
            }),
        ),
    );
    await openHome(page);
    await expect(page.getByText('Star a tool to pin it here')).toHaveCount(0);
    await page.getByRole('button', { name: 'All favorites' }).click();
    await expect(page).toHaveURL(/\/favorites$/);
});

test('Most used stays hidden until there are enough counts', async ({ page }) => {
    await openHome(page);
    await expect(page.getByRole('heading', { name: 'Common tasks' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Most used' })).toHaveCount(0);
});

for (const width of [375, 768, 1200, 1440, 1700])
    test(`nothing overflows at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openHome(page);
        const cut = await page.evaluate(() => {
            const footer = document.querySelector('footer');
            const column = footer?.parentElement?.parentElement;
            if (!column) return ['no page'];
            const right = column.getBoundingClientRect().right;
            return [...column.querySelectorAll('h1,h2,h3,p,section,footer,ol')]
                .filter((node) => node.getBoundingClientRect().right > right + 1)
                .map((node) => node.textContent?.slice(0, 40));
        });
        expect(cut).toEqual([]);
    });

test('words typed before the page is ready still search', async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\.(m?js|tsx?)(\?|$)|\/@/, async (route) => {
        if (route.request().resourceType() !== 'stylesheet') await held;
        await route.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    const search = page.getByRole('combobox', { name: 'Search tools' });
    await search.fill('merge pdf');
    release();
    await expect(page.getByRole('option', { name: /^Merge PDF/ })).toBeVisible();
    await expect(search).toHaveValue('merge pdf');
});

test('search by meaning asks before its download on Home, and Enter starts it', async ({
    page,
}) => {
    await page.context().route(/huggingface\.co/, (route) => route.abort());
    await openHome(page);
    const search = page.getByRole('combobox', { name: 'Search tools' });
    await search.fill('hide who is in my picture');
    await page.getByRole('option', { name: /^Search by meaning/ }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('button', { name: 'Download' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveAccessibleName('The download didn’t finish');
    await dialog.getByRole('button', { name: 'Not now' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(search).toHaveValue('hide who is in my picture');
});

test('Ask instead takes a full row when there is no room beside the toolkit', async ({ page }) => {
    const top = async (name: string) =>
        (await page.getByRole('heading', { name, exact: true }).boundingBox())?.y ?? NaN;
    await page.setViewportSize({ width: 1060, height: 900 });
    await page.goto('/');
    await expect
        .poll(async () => (await top('Ask instead')) - (await top('Your toolkit')))
        .toBeGreaterThan(60);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(async () => (await top('Ask instead')) - (await top('Your toolkit'))).toBe(0);
});

for (const [format, text, option, address, filled] of [
    ['jwt', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln', 'JWT decoder', 'jwt-decoder', /^eyJ/],
    ['sql', 'select id from users where id = 1', 'SQL formatter', 'sql-formatter', /^select id/],
    ['yaml', 'name: app\nports:\n  - 80', 'YAML formatter', 'yaml-formatter', /^name: app/],
    ['md', '# Title\n\n- one\n- two', 'Markdown to HTML', 'markdown-to-html', /^# Title/],
    ['curl', 'curl -X POST https://example.com', 'cURL converter', 'curl-converter', /^curl -X/],
    ['url', 'https://example.com/a?b=1', 'URL parser', 'url-parser', /^https:/],
    ['base64', 'SGVsbG8sIHdvcmxkIQ==', 'Base64 decoder', 'base64-decoder', /^SGVs/],
    ['tsv', 'id\tname\n1\tAda', 'TSV to CSV', 'tsv-to-csv', /^id\tname/],
    ['timestamp', '1767225600', 'Timestamp converter', 'timestamp-converter', /^1767225600$/],
] as const)
    test(`pasted ${format} is recognized and arrives in ${option}`, async ({ page }) => {
        await openHome(page);
        await expect(async () => {
            await pasteText(page, text);
            await expect(page.getByText(new RegExp(`^pasted\\.${format} `))).toBeVisible({
                timeout: 1000,
            });
        }).toPass();
        await expect(page.getByRole('option', { name: /^Text cleaner/ })).toHaveCount(1);
        await page.getByRole('option', { name: new RegExp(`^${option}`) }).click();
        await expect(page).toHaveURL(new RegExp(`/tools/${address}$`));
        const field =
            format === 'timestamp'
                ? page.getByRole('textbox', { name: 'Timestamp', exact: true })
                : page.locator('textarea').first();
        await expect(field).toHaveValue(filled);
    });
