import { expect, test, type Page } from '@playwright/test';

import { inputFields, openTool, stubBrowser, taskButton } from './support';

const DAY = 86_400_000;

type Seed = Record<string, unknown>;

async function seed(page: Page, changes: Record<string, unknown>, stores: Seed = {}) {
    await page.addInitScript(
        ({ settings, others }) => {
            if (sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            localStorage.setItem(
                'devtools.settings',
                JSON.stringify({ state: { changes: settings }, version: 0 }),
            );
            for (const [name, value] of Object.entries(others))
                localStorage.setItem(name, JSON.stringify(value));
        },
        { settings: changes, others: stores },
    );
}

const stored = <T>(page: Page, name: string) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), name) as Promise<T>;

const item = (title: string, at?: number) => ({
    title,
    tool: 'Sort lines',
    detail: 'b · a',
    day: 'Today',
    time: '10:00',
    size: '0.1 KB',
    kind: 'code',
    preview: ['a', 'b'],
    ...(at === undefined ? {} : { at }),
});

const message = (id: string, at: number) => ({
    id,
    text: id,
    files: [],
    time: '10:00',
    hits: [],
    at,
});

async function seedModels(page: Page, uses: Record<string, number>) {
    await page.evaluate(async (used) => {
        const cache = await caches.open('transformers-cache');
        for (const [owner, id] of [
            ['Xenova', 'm2m100_418M'],
            ['Xenova', 'all-MiniLM-L6-v2'],
        ])
            await cache.put(
                `https://huggingface.co/${owner}/${id}/resolve/main/onnx/model.onnx`,
                new Response('x'.repeat(2_000_000), {
                    headers: { 'content-length': '2000000' },
                }),
            );
        localStorage.setItem('devtools.model-used', JSON.stringify(used));
    }, uses);
}

async function slowBrokenModels(page: Page) {
    await stubBrowser(page);
    await page.route(/huggingface\.co|hf\.co|cdn-lfs/, async (route) => {
        await new Promise((wait) => setTimeout(wait, 2500));
        await route.fulfill({ status: 200, contentType: 'application/json', body: 'not a model' });
    });
}

const settingsPage = async (page: Page, section: string) => {
    await page.goto(`/settings?section=${section}`);
    await page.waitForLoadState('networkidle');
};

async function sendChat(page: Page, text: string) {
    const box = page.getByRole('textbox', { name: 'Message' });
    await expect(async () => {
        await box.fill(text);
        await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled({ timeout: 1000 });
    }).toPass();
    await page.getByRole('button', { name: 'Send' }).click();
}

const hitCard = (page: Page) =>
    page.getByText('Tools that fit this request:').last().locator('xpath=..');

test.describe('Settings: AI models, AI workspace and storage', () => {
    test('a fresh install shows nothing as modified', async ({ page }) => {
        await stubBrowser(page);
        for (const section of ['general', 'appear', 'editors']) {
            await settingsPage(page, section);
            await expect(page.getByText(/^\d+ settings?$/)).toBeVisible();
            await expect(page.getByText(/· \d+ modified$/)).toHaveCount(0);
        }
        await expect(page.getByRole('button', { name: 'Restore defaults' })).toBeDisabled();
    });

    test('with Ask before every download off, voice typing downloads at once', async ({ page }) => {
        await slowBrokenModels(page);
        await seed(page, { 'AI models: Ask before every download': false });
        await page.goto('/ai');
        await page.waitForLoadState('networkidle');
        await expect(async () => {
            await page.getByRole('button', { name: 'Speak instead' }).click();
            await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 1000 });
        }).toPass();
        const dialog = page.getByRole('alertdialog');
        await expect(dialog.getByRole('heading')).toHaveText(/Downloading the voice typing model/);
        await expect(dialog.getByRole('progressbar')).toBeVisible();
        await expect(dialog.getByRole('button', { name: 'Download' })).toHaveCount(0);
    });

    test('with Ask before every download off, search by meaning downloads at once', async ({
        page,
    }) => {
        await slowBrokenModels(page);
        await seed(page, { 'AI models: Ask before every download': false });
        await page.goto('/settings');
        await page.waitForLoadState('networkidle');
        await expect(async () => {
            if (!(await page.getByRole('dialog').isVisible()))
                await page.keyboard.press('Control+Shift+P');
            await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
            await page.getByRole('dialog').getByRole('combobox').fill('tidy up my writing please');
            await page.getByRole('option', { name: /^Search by meaning/ }).click();
            await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 1000 });
        }).toPass();
        await expect(page.getByRole('alertdialog').getByRole('heading')).toHaveText(
            /Downloading the meaning model/,
        );
    });

    test('models unused past the limit are removed on start, and cards say when each was used', async ({
        page,
    }) => {
        await stubBrowser(page);
        await settingsPage(page, 'models');
        const now = Date.now();
        await seedModels(page, { m2m100_418M: now - 40 * DAY, 'all-MiniLM-L6-v2': now - 2 * DAY });
        await page.evaluate(() =>
            localStorage.setItem(
                'devtools.settings',
                JSON.stringify({
                    state: { changes: { 'AI models: Remove models not used for': '30 days' } },
                    version: 0,
                }),
            ),
        );
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(page.getByText(/^Last used 2 days ago · used by/)).toBeVisible();
        const translation = page
            .locator('div', { has: page.getByText('Translation model', { exact: true }) })
            .last();
        await expect(translation.getByRole('button', { name: 'Download' })).toBeVisible();
        const uses = await stored<Record<string, number>>(page, 'devtools.model-used');
        expect(Object.keys(uses)).toEqual(['all-MiniLM-L6-v2']);
        await settingsPage(page, 'storage');
        await expect(page.getByText(/^2 MB · 1 downloaded model$/)).toBeVisible();
    });

    test('picking another tool is learnt, put first next time, counted and cleared', async ({
        page,
    }) => {
        await stubBrowser(page);
        await seed(page, { 'AI workspace: Open a tool from the chat': 'Full page' });
        await page.goto('/ai');
        await page.waitForLoadState('networkidle');
        await sendChat(page, 'Resize my photo');
        const first = hitCard(page).getByRole('button');
        await expect(first.nth(1)).toBeVisible();
        const proposed = (await first.first().innerText()).trim();
        const picked = (await first.nth(1).innerText()).trim();
        expect(picked).not.toBe(proposed);
        await first.nth(1).click();
        await expect(page).toHaveURL(/\/tools\//);
        const learnt = await stored<{ state: { choices: { tool: string }[] } }>(
            page,
            'devtools.learnt-choices',
        );
        expect(learnt.state.choices).toHaveLength(1);
        await page.goto('/ai');
        await page.waitForLoadState('networkidle');
        await sendChat(page, 'resize my photo');
        await expect(hitCard(page).getByRole('button').first()).toHaveText(picked);
        await settingsPage(page, 'aiws');
        await expect(page.getByText('1 choice.', { exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Clear', exact: true }).click();
        await page.getByRole('button', { name: 'Clear choices' }).click();
        await expect(page.getByText('0 choices.', { exact: true })).toBeVisible();
        const cleared = await stored<{ state: { choices: unknown[] } }>(
            page,
            'devtools.learnt-choices',
        );
        expect(cleared.state.choices).toHaveLength(0);
    });

    test('with learning off, nothing is learnt', async ({ page }) => {
        await stubBrowser(page);
        await seed(page, {
            'AI workspace: Learn from my choices in the AI workspace': false,
            'AI workspace: Open a tool from the chat': 'Full page',
        });
        await page.goto('/ai');
        await page.waitForLoadState('networkidle');
        await sendChat(page, 'Resize my photo');
        await hitCard(page).getByRole('button').nth(1).click();
        await expect(page).toHaveURL(/\/tools\//);
        const learnt = await stored<{ state: { choices: unknown[] } } | null>(
            page,
            'devtools.learnt-choices',
        );
        expect(learnt?.state.choices ?? []).toHaveLength(0);
    });

    test('a tool opens beside the chat by default', async ({ page }) => {
        await stubBrowser(page);
        await page.goto('/ai');
        await page.waitForLoadState('networkidle');
        await sendChat(page, 'Resize my photo');
        await hitCard(page).getByRole('button').first().click();
        await expect(page).toHaveURL(/\/ai/);
        await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
    });

    test('old chats and old Recent items are removed on start', async ({ page }) => {
        await stubBrowser(page);
        const now = Date.now();
        await seed(
            page,
            { 'AI workspace: Keep chats for': '30 days', 'Storage: Keep Recent for': '7 days' },
            {
                'devtools.chats': {
                    state: {
                        started: ['old chat', 'new chat'],
                        threads: {
                            'old chat': [message('a', now - 40 * DAY)],
                            'new chat': [message('b', now - DAY)],
                        },
                        renamed: {},
                        hidden: [],
                    },
                    version: 0,
                },
                'devtools.library': {
                    state: {
                        saved: [],
                        recent: [
                            item('old', now - 10 * DAY),
                            item('new', now - DAY),
                            item('undated'),
                        ],
                    },
                    version: 1,
                },
            },
        );
        await settingsPage(page, 'storage');
        await expect
            .poll(async () => {
                const chats = await stored<{ state: { started: string[] } }>(
                    page,
                    'devtools.chats',
                );
                return chats.state.started;
            })
            .toEqual(['new chat']);
        const library = await stored<{ state: { recent: { title: string }[] } }>(
            page,
            'devtools.library',
        );
        expect(library.state.recent.map((one) => one.title)).toEqual(['new', 'undated']);
        await expect(page.getByText(/^1 chat · \d+ KB$/)).toBeVisible();
        await expect(page.getByText(/^2 items · \d+ KB$/)).toBeVisible();
    });

    test('the Library exports, clears, imports and clears again', async ({ page }) => {
        await seed(
            page,
            {},
            {
                'devtools.library': {
                    state: { saved: [item('one'), item('two')], recent: [] },
                    version: 1,
                },
            },
        );
        await settingsPage(page, 'storage');
        const clear = page.getByRole('button', { name: 'Clear…' }).first();
        const empty = async () => {
            await clear.click();
            await page.getByRole('button', { name: 'Clear Library' }).click();
            await expect(page.getByText(/^0 items · /)).toBeVisible();
            await expect(clear).toBeDisabled();
        };
        const [file] = await Promise.all([
            page.waitForEvent('download'),
            page.getByRole('button', { name: 'Export' }).click(),
        ]);
        await empty();
        const [picker] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.getByRole('button', { name: 'Import' }).click(),
        ]);
        await picker.setFiles(await file.path());
        await expect(page.getByText(/^Added 2 items from/)).toBeVisible();
        await expect(clear).toBeEnabled();
        await empty();
    });

    test('Clear chats works again after new chats, even with an old cleared mark', async ({
        page,
    }) => {
        await seed(
            page,
            { 'Storage: Chats': true },
            {
                'devtools.chats': {
                    state: {
                        started: ['a chat'],
                        threads: { 'a chat': [message('a', Date.now())] },
                        renamed: {},
                        hidden: [],
                    },
                    version: 0,
                },
            },
        );
        await settingsPage(page, 'storage');
        await expect(page.getByText(/^1 chat · /)).toBeVisible();
        const clear = page.getByRole('button', { name: 'Clear…' }).last();
        await clear.click();
        await page.getByRole('button', { name: 'Delete chats' }).click();
        await expect(page.getByText(/^0 chats · /)).toBeVisible();
        await expect(clear).toBeDisabled();
    });

    test('Work with lists only the ticked assistants', async ({ page }) => {
        await stubBrowser(page);
        await seed(page, { 'AI workspace: Work with': ['Claude'] });
        await openTool(page, 'sort-lines');
        await inputFields(page).first().click();
        await page.keyboard.insertText('b\na');
        await taskButton(page, 'Share').click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('radio', { name: 'Work with AI' }).click();
        await expect(dialog.getByRole('button', { name: 'Claude' })).toBeVisible();
        await expect(dialog.getByRole('button', { name: 'ChatGPT' })).toHaveCount(0);
        await expect(dialog.getByRole('button', { name: 'Gemini' })).toHaveCount(0);
    });

    test('Keep this data asks the browser and shows its answer', async ({ page }) => {
        await stubBrowser(page);
        await page.addInitScript(() => {
            let kept = false;
            const calls = { persist: 0 };
            (window as unknown as { __persist: typeof calls }).__persist = calls;
            Object.defineProperty(navigator.storage, 'persisted', {
                configurable: true,
                value: async () => kept,
            });
            Object.defineProperty(navigator.storage, 'persist', {
                configurable: true,
                value: async () => {
                    calls.persist += 1;
                    kept = true;
                    return true;
                },
            });
        });
        await settingsPage(page, 'storage');
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        (window as unknown as { __persist: { persist: number } }).__persist.persist,
                ),
            )
            .toBeGreaterThan(0);
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(
            page.getByText(
                'The browser agreed: it won’t clear your Library and models on its own.',
            ),
        ).toBeVisible();
    });

    test('real figures: storage, shared links, API key and About', async ({ page }) => {
        await stubBrowser(page);
        const link = (id: string, password: boolean, ended = false) => ({
            id,
            title: id,
            tool: 'Sort lines',
            password,
            expiry: '7 days',
            views: 0,
            created: 'Today',
            ended,
            ownerToken: 'x',
            url: `https://example.test/s/${id}`,
        });
        await seed(
            page,
            {},
            {
                'devtools.library': {
                    state: { saved: [item('one'), item('two'), item('three')], recent: [] },
                    version: 1,
                },
                'devtools.shared-links': {
                    state: { links: [link('a', true), link('b', false), link('c', true, true)] },
                    version: 0,
                },
            },
        );
        await settingsPage(page, 'storage');
        await expect(page.getByText(/^3 items · \d+ KB$/)).toBeVisible();
        await expect(page.getByText(/^0 chats · 0 KB$/)).toBeVisible();
        await expect(page.getByText(/^\d+ (KB|MB|GB) used$/)).toBeVisible();
        await expect(page.getByText('104 MB used')).toHaveCount(0);
        await expect(page.getByText('128 items · 31 MB')).toHaveCount(0);

        await settingsPage(page, 'data');
        await expect(
            page.getByText('2 active, 1 with a password. Manage them in Library → Shared.'),
        ).toBeVisible();

        await settingsPage(page, 'api');
        await expect(page.getByText(/No key is kept in this browser/)).toBeVisible();
        await expect(page.getByText(/dtk_/)).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'New key' })).toBeVisible();

        await settingsPage(page, 'about');
        await expect(page.getByText(/^Version \d{4}\.\d{2}\.\d{2}$/).first()).toBeVisible();
        await expect(page.getByText('Up to date')).toHaveCount(0);
        await expect(page.getByText(/build 251d6c8/)).toHaveCount(0);
    });

    test('Reset also clears the old key and model flags', async ({ page }) => {
        await stubBrowser(page);
        await seed(page, {
            'api:revoked': true,
            'model:Translator': 'ok',
            'Appearance: Density': 'Compact',
        });
        await settingsPage(page, 'data');
        await page.getByRole('button', { name: 'Reset…' }).click();
        await page.getByRole('button', { name: 'Reset settings' }).click();
        await expect(async () => {
            const settings = await stored<{ state: { changes: Record<string, unknown> } }>(
                page,
                'devtools.settings',
            );
            expect(settings.state.changes['api:revoked']).toBeUndefined();
            expect(settings.state.changes['model:Translator']).toBeUndefined();
            expect(settings.state.changes['Appearance: Density']).toBe('Comfortable');
        }).toPass();
    });
});
