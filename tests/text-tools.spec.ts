import { readFileSync } from 'node:fs';

import { expect, test, type Browser, type Page } from '@playwright/test';

import {
    LOCAL_FILE_TOOLS,
    MODEL_TOOLS,
    TEXT_TOOLS,
    chooseMenuItem,
    expectResult,
    firstLines,
    freshPage,
    hydrationWarnings,
    inputFields,
    main,
    menuItems,
    openTool,
    recorded,
    seedValues,
    stubBrowser,
    taskButton,
    tidy,
    typeInput,
    type Example,
} from './support';
import { exampleFor, generatesAlone } from './examples';

const SIGNATURES: Record<string, string> = { pdf: '%PDF', docx: 'PK', png: '\u0089PNG', zip: 'PK' };
const TEXT_FILES = new Set([
    'txt',
    'md',
    'html',
    'json',
    'diff',
    'patch',
    'csv',
    'tsv',
    'xml',
    'yaml',
]);
const MODEL_INPUT = 'The cat sat on the mat\nA dog ran in the park\nThe kitten sat on the rug';
const PASSWORD = 'test-pass-4821';

type Tool = { id: string; name: string };
type Check = (page: Page, example: Example, browser: Browser) => Promise<void>;

const ENTITIES: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    '#39': "'",
    nbsp: ' ',
};

const words = (text: string, extension: string) =>
    (extension === 'csv' ? text.toLowerCase() : text)
        .replace(/<style[\s\S]*?<\/style>/g, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name] ?? ' ')
        .match(/[\p{L}\p{N}]+/gu) ?? [];

const holds = (file: string, text: string, extension: string) => {
    const found = new Set(words(file, extension));
    return words(text, extension)
        .slice(0, 12)
        .filter((word) => !found.has(word));
};

const resultLines = (example: Example) =>
    firstLines(example.expected).map((line) => line.replace(/\s+/g, ' ').slice(0, 40));

async function shareDialog(page: Page, way: string) {
    await taskButton(page, 'Share').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('radio', { name: way }).click();
    return dialog;
}

async function makeLink(page: Page, password?: string) {
    const dialog = await shareDialog(page, 'Link');
    if (password) {
        await dialog.getByRole('switch', { name: 'Require a password' }).click();
        await dialog.getByRole('textbox', { name: 'Password' }).fill(password);
    }
    await page.evaluate(() => {
        window.__test.copied = [];
    });
    await dialog.getByRole('button', { name: 'Create link' }).click();
    await expect
        .poll(async () => (await recorded(page)).copied.at(-1) ?? '')
        .toMatch(/^https?:\/\//);
    return (await recorded(page)).copied.at(-1) ?? '';
}

async function stopLink(page: Page) {
    const stop = page.getByRole('dialog').getByRole('button', { name: 'Stop link' });
    if (await stop.isVisible()) await stop.click();
}

async function openShared(browser: Browser, url: string) {
    const other = await freshPage(browser);
    await other.goto(url);
    await other.waitForLoadState('networkidle');
    return other;
}

async function settle(page: Page, tool: Tool, example: Example) {
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    if (!new URL(page.url()).pathname.endsWith(`/tools/${tool.id}`)) {
        await openTool(page, tool.id);
        await expectResult(page, example);
    }
}

function checksFor(tool: Tool): [string, Check][] {
    const list: [string, Check][] = [
        [
            'downloads every format',
            async (page, example) => {
                await taskButton(page, 'Download options').click();
                const labels = (await menuItems(page)).map((label) =>
                    label.replace(/\s+/g, ' ').trim(),
                );
                await page.keyboard.press('Escape');
                expect(labels.length, 'the Download menu offers formats').toBeGreaterThan(0);
                for (const label of labels) {
                    await taskButton(page, 'Download options').click();
                    if (/^print/i.test(label)) {
                        const before = (await recorded(page)).printed;
                        await chooseMenuItem(page, label);
                        await expect
                            .poll(async () => (await recorded(page)).printed)
                            .toBe(before + 1);
                        continue;
                    }
                    const [download] = await Promise.all([
                        page.waitForEvent('download', { timeout: 15_000 }),
                        chooseMenuItem(page, label),
                    ]);
                    const name = download.suggestedFilename();
                    const extension = name.split('.').pop()?.toLowerCase() ?? '';
                    const bytes = readFileSync(await download.path());
                    expect(bytes.length, `${label}: the file is not empty`).toBeGreaterThan(0);
                    const signature = SIGNATURES[extension];
                    if (signature)
                        expect(
                            bytes.subarray(0, signature.length).toString('latin1'),
                            `${label}: a real .${extension} file`,
                        ).toBe(signature);
                    if (extension === 'json') {
                        expect(
                            () => JSON.parse(bytes.toString('utf8')),
                            `${label}: valid JSON`,
                        ).not.toThrow();
                    } else if (TEXT_FILES.has(extension) && !example.varies) {
                        const text = bytes.toString('utf8');
                        const source =
                            typeof example.input === 'string' &&
                            ['md', 'tex'].includes(extension) &&
                            holds(text, example.input, extension).length === 0;
                        if (!source)
                            expect(
                                holds(text, firstLines(example.expected).join('\n'), extension),
                                `${label}: words of the result missing from the file`,
                            ).toEqual([]);
                    }
                }
            },
        ],
        [
            'copies the result from the right-click menu',
            async (page, example) => {
                const box = await main(page).boundingBox();
                if (!box) throw new Error('no workspace');
                await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.5, {
                    button: 'right',
                });
                await page.evaluate(() => {
                    window.__test.copied = [];
                });
                await chooseMenuItem(page, 'Copy');
                if (!example.varies)
                    await expect
                        .poll(async () => tidy((await recorded(page)).copied.at(-1) ?? ''))
                        .toBe(tidy(example.expected));
            },
        ],
        [
            'emails the result',
            async (page, example) => {
                if (example.secret) return;
                const dialog = await shareDialog(page, 'Email');
                await dialog.getByLabel('Email address').fill('someone@example.test');
                await dialog.getByRole('button', { name: 'Send' }).click();
                const mail = async () =>
                    (await recorded(page)).opened.find((url) => url.startsWith('mailto:')) ?? '';
                await expect.poll(mail).not.toBe('');
                const body = decodeURIComponent(await mail()).replace(/\s+/g, ' ');
                for (const line of resultLines(example)) expect(body).toContain(line);
            },
        ],
        [
            'works with AI',
            async (page, example) => {
                if (example.secret) return;
                for (const assistant of ['ChatGPT', 'Claude', 'Gemini']) {
                    const dialog = await shareDialog(page, 'Work with AI');
                    await page.evaluate(() => {
                        window.__test.opened = [];
                    });
                    await dialog.getByRole('button', { name: assistant }).click();
                    await expect.poll(async () => (await recorded(page)).opened.length).toBe(1);
                    const seen = await recorded(page);
                    const carried =
                        `${decodeURIComponent(seen.opened[0] ?? '')}\n${seen.copied.at(-1) ?? ''}`.replace(
                            /\s+/g,
                            ' ',
                        );
                    for (const line of resultLines(example))
                        expect(
                            carried,
                            `${assistant} gets the result, in the address or ready to paste`,
                        ).toContain(line);
                }
            },
        ],
        [
            'shares a link that shows the result',
            async (page, example, browser) => {
                if (example.secret) {
                    const dialog = await shareDialog(page, 'Link');
                    await expect(
                        dialog.getByRole('switch', { name: 'Include secrets' }),
                    ).not.toBeChecked();
                    await expect(dialog).toContainText('Hidden:');
                    return;
                }
                const url = await makeLink(page);
                const other = await openShared(browser, url);
                for (const line of resultLines(example))
                    await expect(other.locator('body')).toContainText(line);
                await other.context().close();
                await stopLink(page);
            },
        ],
        [
            'shares a password-protected link',
            async (page, example, browser) => {
                if (example.secret) return;
                const url = await makeLink(page, PASSWORD);
                const other = await openShared(browser, url);
                await expect(other.locator('body')).toContainText('Enter the password to open');
                await other.getByRole('textbox', { name: 'Password' }).fill('wrong-pass-1');
                await other.getByRole('button', { name: 'Unlock' }).click();
                await expect(other.locator('body')).toContainText('isn’t right');
                await other.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
                await other.getByRole('button', { name: 'Unlock' }).click();
                for (const line of resultLines(example))
                    await expect(other.locator('body')).toContainText(line);
                await other.context().close();
                await stopLink(page);
            },
        ],
        [
            'saves to My library and reopens',
            async (page, example) => {
                await taskButton(page, 'Save').click();
                await chooseMenuItem(page, 'Save to Library');
                await page.goto('/library');
                const item = page
                    .getByRole('button', { name: new RegExp(`^${tool.name} · `) })
                    .first();
                await expect(item).toBeVisible();
                const stored = await page.evaluate(
                    () => localStorage.getItem('devtools.library') ?? '',
                );
                for (const secret of example.secrets)
                    expect(stored.includes(secret), 'secrets never reach a saved item').toBe(false);
                await item.click();
                await page.getByRole('button', { name: `Open in ${tool.name}` }).click();
                await expect(page).toHaveURL(new RegExp(`/tools/${tool.id}`));
                await expectResult(page, example);
            },
        ],
        [
            'sends the result to another tool',
            async (page, example) => {
                if (example.secret) return;
                const box = await main(page).boundingBox();
                if (!box) throw new Error('no workspace');
                const send = page.getByRole('menuitem', { name: 'Send to another tool' });
                await expect(async () => {
                    await page.keyboard.press('Escape');
                    await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.5, {
                        button: 'right',
                    });
                    await expect(send).toBeVisible({ timeout: 1000 });
                }).toPass({ timeout: 15_000 });
                await send.hover();
                const submenu = page.getByRole('menu').nth(1);
                await expect(submenu).toBeVisible();
                await submenu.getByRole('menuitem').first().click();
                await expect(page).not.toHaveURL(new RegExp(`/tools/${tool.id}$`));
                const carried = firstLines(example.expected, 1)[0] ?? '';
                await expect(inputFields(page).first()).toContainText(carried.slice(0, 30));
            },
        ],
        [
            'runs from the AI workspace',
            async (page, example) => {
                if (example.secret || typeof example.input !== 'string') return;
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
                    .fill(`${tool.name}:\n${example.input}`);
                await page.getByRole('button', { name: 'Send' }).click();
                if (!example.plain) {
                    await expect(page.getByText(/^Still needed in the tool: /)).toBeVisible();
                    await expect(
                        page.getByRole('button', { name: `Open in ${tool.name}` }).last(),
                    ).toBeVisible();
                    return;
                }
                await expect(page.getByText(`Done: ${tool.name} on your text`)).toBeVisible();
                const copy = page.getByRole('button', { name: 'Copy', exact: true });
                if ((await copy.count()) === 0) {
                    await expect(
                        page.getByRole('button', { name: /^(Download|Save as PDF)/ }).last(),
                    ).toBeVisible();
                    return;
                }
                await page.evaluate(() => {
                    window.__test.copied = [];
                });
                await copy.last().click();
                if (!example.varies)
                    await expect
                        .poll(async () => tidy((await recorded(page)).copied.at(-1) ?? ''))
                        .toBe(tidy(example.plain));
            },
        ],
    ];
    return list;
}

test.afterEach(({ page }) => {
    expect(hydrationWarnings(page), 'the page hydrates without warnings').toEqual([]);
});

for (const tool of TEXT_TOOLS) {
    const { id } = tool;

    test.describe(`${tool.name} (${id})`, () => {
        test('starts empty', async ({ page }) => {
            await stubBrowser(page);
            await openTool(page, id);
            for (const field of await inputFields(page).all()) {
                const value = await field.evaluate((node) =>
                    node instanceof HTMLTextAreaElement ? node.value : (node.textContent ?? ''),
                );
                expect(value.trim(), 'the input starts empty').toBe('');
            }
            await expect(main(page)).not.toContainText(/contract\.pdf|IMG_\d+/);
            if (!generatesAlone(id))
                await expect(
                    taskButton(page, 'Download'),
                    'nothing to download yet',
                ).toBeDisabled();
        });

        if (LOCAL_FILE_TOOLS.includes(id)) {
            test('works with a real file', () => {
                test.fixme(true, 'local-file tools need file fixtures; not automated yet');
            });
            return;
        }

        if (MODEL_TOOLS.includes(id)) {
            test('asks before downloading its model', async ({ page }) => {
                await stubBrowser(page);
                const fetched: string[] = [];
                page.on('request', (request) => {
                    if (/huggingface|hf\.co/.test(request.url())) fetched.push(request.url());
                });
                await seedValues(
                    page,
                    id,
                    id === 'translator'
                        ? { engine: 'Downloaded model', from: 'English', to: 'Spanish' }
                        : {},
                );
                await openTool(page, id);
                await inputFields(page).first().click();
                await page.keyboard.insertText(MODEL_INPUT);
                const dialog = page.getByRole('alertdialog');
                await expect(dialog).toBeVisible();
                await expect(dialog).toContainText(/about \d+ MB/);
                await expect(dialog.getByRole('button', { name: 'Download' })).toBeVisible();
                await dialog.getByRole('button', { name: 'Not now' }).click();
                await expect(dialog).toBeHidden();
                expect(fetched, 'nothing is fetched before the user agrees').toEqual([]);
            });

            return;
        }

        test('works everywhere', async ({ page, browser }) => {
            test.setTimeout(420_000);
            await stubBrowser(page);
            const example = await exampleFor(id);
            expect(example, 'the tool has an example to test with').not.toBeNull();
            if (!example) return;
            await seedValues(page, id, example.options);
            await openTool(page, id);
            let working = true;
            await test.step('works on its page', async () => {
                try {
                    await typeInput(page, example);
                    await expectResult(page, example);
                } catch (error) {
                    working = false;
                    expect.soft(String(error), 'works on its page').toBe('');
                }
            });
            if (!working) return;
            for (const [name, check] of checksFor(tool)) {
                await test.step(name, async () => {
                    try {
                        await check(page, example, browser);
                    } catch (error) {
                        expect.soft(String(error).slice(0, 600), name).toBe('');
                    }
                    await settle(page, tool, example).catch(() => undefined);
                });
            }
        });
    });
}
