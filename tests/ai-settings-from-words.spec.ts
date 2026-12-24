import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { awake, stubBrowser } from './support';

type Catalog = { groups: { sections: { tools: { id: string; name: string }[] }[] }[] };
type Options = Record<string, unknown>;
type Check =
    | { kind: 'result'; input: string; options: Options }
    | { kind: 'stored'; stored: Options }
    | { kind: 'trace' };
type Case = { tool: string; ask: string; rows: string[]; check: Check; pick?: boolean };
type Engine = {
    TOOLS: Record<
        string,
        {
            options: unknown;
            run: (input: string, options: unknown, context: unknown) => unknown;
            emailText: (result: unknown) => unknown;
        }
    >;
};
type Define = {
    optionsOf: (schema: unknown, values: Options) => unknown;
    idleContext: () => unknown;
};

const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')) as Catalog;
const NAMES = new Map(
    catalog.groups.flatMap((group) =>
        group.sections.flatMap((section) => section.tools.map((tool) => [tool.id, tool.name])),
    ),
);
const WORDS = Array.from({ length: 200 }, () => 'word').join(' ');
const OPEN_KEY = 'AI workspace: Open a tool from the chat';

const CASES: Case[] = [
    {
        tool: 'sort-lines',
        ask: 'sort these lines by length, descending',
        rows: ['Sort order · length', 'Descending · On'],
        check: {
            kind: 'result',
            input: 'bb\na\nccc',
            options: { order: 'length', descending: true },
        },
    },
    {
        tool: 'case-converter',
        pick: true,
        ask: 'convert to snake case',
        rows: ['Case · snake'],
        check: { kind: 'result', input: 'Hello World', options: { case: 'snake' } },
    },
    {
        tool: 'shuffle-lines',
        ask: 'shuffle these lines with seed 42',
        rows: ['Seed · 42'],
        check: { kind: 'result', input: 'a\nb\nc\nd\ne\nf', options: { seed: 42 } },
    },
    {
        tool: 'text-cleaner',
        ask: 'clean up this text and remove duplicates',
        rows: ['Steps · trim lines, spaces, empty, duplicates'],
        check: {
            kind: 'result',
            input: ' a \na\n\nb',
            options: { steps: ['trim-lines', 'spaces', 'empty', 'duplicates'] },
        },
    },
    {
        tool: 'repeated-phrase-finder',
        ask: 'find repeated phrases of 3 words',
        rows: ['Phrase length · 3'],
        check: {
            kind: 'result',
            input: 'the big cat ran. the big cat sat.',
            options: { phraseLength: 3 },
        },
    },
    {
        tool: 'reading-time',
        ask: 'reading time at a reading speed of 100',
        rows: ['Reading speed · 100'],
        check: { kind: 'result', input: WORDS, options: { readingSpeed: 100 } },
    },
    {
        tool: 'text-analyzer',
        ask: 'analyze this text with reading speed 100',
        rows: ['Reading speed · 100'],
        check: { kind: 'result', input: WORDS, options: { readingSpeed: 100 } },
    },
    {
        tool: 'fancy-text-generator',
        ask: 'fancy text in script style',
        rows: ['Group · Script'],
        check: { kind: 'result', input: 'hello', options: { group: 'Script' } },
    },
    {
        tool: 'leet-text',
        ask: 'leet text in ascii art style',
        rows: ['Group · ASCII Art'],
        check: { kind: 'result', input: 'hello', options: { group: 'ASCII Art' } },
    },
    {
        tool: 'text-art',
        ask: 'text art as braille art',
        rows: ['Group · Braille Art'],
        check: { kind: 'result', input: 'hi', options: { group: 'Braille Art' } },
    },
    {
        tool: 'text-redactor',
        ask: 'redact this text with placeholder style',
        rows: ['Mask style · placeholder'],
        check: {
            kind: 'result',
            input: 'mail me at ann@site.com',
            options: { style: 'placeholder' },
        },
    },
    {
        tool: 'text-redactor',
        ask: 'redact this text, hide names and emails',
        rows: ['Emails · On', 'Full names · On'],
        check: {
            kind: 'result',
            input: 'Ada Lovelace: ann@site.com',
            options: { emails: true, fullNames: true },
        },
    },
    {
        tool: 'find-and-replace',
        ask: "find and replace 'cat' with dog, ignore case",
        rows: ['Pattern · cat', 'Replace · dog', 'Flags · gi'],
        check: {
            kind: 'result',
            input: 'Cat cat',
            options: { pattern: 'cat', replace: 'dog', flags: 'gi' },
        },
    },
    {
        tool: 'token-counter',
        ask: 'count tokens with a 32k context and 500 output tokens',
        rows: ['Context · 32000', 'Expected output · 500'],
        check: {
            kind: 'result',
            input: 'hello world',
            options: { context: 32000, expectedOutput: 500 },
        },
    },
    {
        tool: 'encrypt-text',
        ask: 'encrypt text with cbc: hello',
        rows: ['Cipher · CBC'],
        check: { kind: 'stored', stored: { cipher: 'cbc' } },
    },
    {
        tool: 'text-diff',
        pick: true,
        ask: 'ignore case and ignore whitespace',
        rows: ['Ignore case · On', 'Ignore whitespace · On'],
        check: { kind: 'stored', stored: { ignoreCase: true, ignoreSpace: true } },
    },
    {
        tool: 'markdown-diff',
        pick: true,
        ask: 'compare case-insensitive',
        rows: ['Ignore case · On'],
        check: { kind: 'stored', stored: { ignoreCase: true } },
    },
    {
        tool: 'lorem-ipsum',
        pick: true,
        ask: '5 sentences in markdown',
        rows: ['Unit · sentences', 'Count · 5', 'Format · Markdown'],
        check: { kind: 'stored', stored: { unit: 'sentences', count: 5, format: 'markdown' } },
    },
    {
        tool: 'emoji',
        pick: true,
        ask: 'food & drink with dark skin tone',
        rows: ['Category · Food & Drink', 'Skin tone · dark'],
        check: { kind: 'stored', stored: { category: 'Food & Drink', skinTone: 'dark' } },
    },
    {
        tool: 'group-lines-by-meaning',
        ask: 'group these lines by meaning loosely:\napple\npear',
        rows: ['Closeness · Loose'],
        check: { kind: 'trace' },
    },
    {
        tool: 'find-similar-lines',
        ask: 'find similar lines closely:\napple\napples',
        rows: ['Closeness · Close'],
        check: { kind: 'trace' },
    },
    {
        tool: 'key-phrase-extractor',
        ask: 'extract the top 5 key phrases: the quick brown fox',
        rows: ['Phrases · 5'],
        check: { kind: 'trace' },
    },
    {
        tool: 'translator',
        ask: 'translate from english to bangla "test message"',
        rows: ['From · English', 'To · Bengali'],
        check: { kind: 'trace' },
    },
];

async function openChat(page: Page, changes: Options = {}) {
    await stubBrowser(page);
    await page.route(/huggingface\.co|hf\.co|cdn-lfs/, (route) => route.abort());
    await page.addInitScript((settings) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem(
            'devtools.settings',
            JSON.stringify({ state: { changes: settings }, version: 0 }),
        );
    }, changes);
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await awake(page);
    return page.getByRole('textbox', { name: 'Message' });
}

async function send(page: Page, text: string, pick?: string) {
    const box = page.getByRole('textbox', { name: 'Message' });
    if (pick) {
        await box.click();
        await box.pressSequentially(`@${pick.slice(0, 10)}`);
        await page
            .getByRole('listbox', { name: 'Tools' })
            .getByRole('option', { name: new RegExp(pick, 'i') })
            .first()
            .click();
        await page.keyboard.insertText(text);
        await page.keyboard.press('Enter');
        return;
    }
    await expect(async () => {
        await box.fill(text);
        await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled({ timeout: 1000 });
    }).toPass();
    await page.getByRole('button', { name: 'Send' }).click();
}

const decision = (page: Page) => page.getByRole('region', { name: 'How it decided' }).last();

async function openSteps(page: Page) {
    await decision(page).getByRole('button', { expanded: false }).first().click();
    await expect(decision(page).getByText('Read the settings from your words')).toBeVisible();
}

function engineOutput(page: Page, tool: string, input: string, options: Options) {
    return page.evaluate(
        async ({ tool, input, options }) => {
            const index = '/src/tools/index.ts';
            const define = '/src/tools/define.ts';
            const { TOOLS } = (await import(index)) as Engine;
            const { optionsOf, idleContext } = (await import(define)) as Define;
            const found = TOOLS[tool];
            if (!found) return '';
            const values = Object.fromEntries(
                Object.entries(options).map(([key, value]) => [
                    key,
                    Array.isArray(value) ? JSON.stringify(value) : value,
                ]),
            );
            try {
                const result = await found.run(
                    input,
                    optionsOf(found.options, values),
                    idleContext(),
                );
                return String(found.emailText(result));
            } catch (error) {
                return String(error);
            }
        },
        { tool, input, options },
    );
}

test.describe('the AI workspace reads each text tool’s settings from the words', () => {
    for (const item of CASES) {
        test(`${item.tool}: ${item.rows.join(', ')}`, async ({ page }) => {
            const full = item.check.kind !== 'stored';
            await openChat(page, full ? { [OPEN_KEY]: 'Full page' } : {});
            const message =
                item.check.kind === 'result' ? `${item.ask}:\n${item.check.input}` : item.ask;
            await send(page, message, item.pick ? NAMES.get(item.tool) : undefined);
            await openSteps(page);
            for (const row of item.rows)
                await expect(decision(page).getByText(row, { exact: true })).toBeVisible();
            if (item.check.kind === 'result') {
                const { input, options } = item.check;
                const wanted = await engineOutput(page, item.tool, input, options);
                const plain = await engineOutput(page, item.tool, input, {});
                expect(wanted).not.toBe(plain);
                await expect(
                    page.getByText(`Done: ${NAMES.get(item.tool) ?? item.tool} on your text`),
                ).toBeVisible();
                await page.getByRole('button', { name: 'Copy', exact: true }).last().click();
                await expect
                    .poll(() => page.evaluate(() => window.__test.copied.at(-1) ?? ''))
                    .toBe(wanted);
            }
            if (item.check.kind === 'stored') {
                const { stored } = item.check;
                await expect
                    .poll(() =>
                        page.evaluate((tool) => {
                            const saved = JSON.parse(
                                localStorage.getItem('devtools.tool-values') ?? '{}',
                            ) as { state?: { tools?: Record<string, Options> } };
                            return saved.state?.tools?.[tool] ?? {};
                        }, item.tool),
                    )
                    .toMatchObject(stored);
            }
        });
    }

    test('without the meaning model on the device, the chat runs and reads only by words', async ({
        page,
    }) => {
        await openChat(page, { [OPEN_KEY]: 'Full page' });
        await send(page, "find and replace 'a' with b, treat it as plain text:\na.a");
        await expect(page.getByText('Done: Find & replace on your text')).toBeVisible();
        await openSteps(page);
        await expect(decision(page).getByText('Pattern · a', { exact: true })).toBeVisible();
        await expect(decision(page).getByText(/ · 0\.\d\d$/)).toHaveCount(0);
        await expect(decision(page).getByText(/Settings by meaning/)).toHaveCount(0);
    });
});

test.describe('settings by meaning with the real model', () => {
    test.skip(!process.env.MODELS, 'downloads the meaning model; run with MODELS=1');

    const MEANT: { ask: string; pick?: string; row: string }[] = [
        { ask: 'ignore upper and lower case', pick: 'text-diff', row: 'Ignore case · On' },
        {
            ask: "find and replace 'a' with b, treat it as plain text:\na.a",
            row: 'Literal · On',
        },
    ];

    for (const item of MEANT)
        test(`“${item.ask.split(/[:\n]/)[0] ?? ''}” → ${item.row}`, async ({ page }) => {
            await stubBrowser(page);
            await page.goto('/ai');
            await page.waitForLoadState('networkidle');
            await page.evaluate(async () => {
                const path =
                    performance
                        .getEntriesByType('resource')
                        .map((entry) => entry.name)
                        .find((name) => name.includes('/src/stores/search-meaning.ts')) ??
                    '/src/stores/search-meaning.ts';
                const store = (await import(path)) as {
                    useSearchMeaning: { getState: () => { start: () => void; status: string } };
                };
                store.useSearchMeaning.getState().start();
            });
            await expect
                .poll(
                    () =>
                        page.evaluate(async () => {
                            const path =
                                performance
                                    .getEntriesByType('resource')
                                    .map((entry) => entry.name)
                                    .find((name) =>
                                        name.includes('/src/stores/search-meaning.ts'),
                                    ) ?? '/src/stores/search-meaning.ts';
                            const store = (await import(path)) as {
                                useSearchMeaning: { getState: () => { status: string } };
                            };
                            return store.useSearchMeaning.getState().status;
                        }),
                    { timeout: 120_000 },
                )
                .toBe('ready');
            await send(page, item.ask, item.pick ? NAMES.get(item.pick) : undefined);
            await openSteps(page);
            await expect(
                decision(page).getByText(new RegExp(`^${item.row} · 0\\.\\d\\d$`)),
            ).toBeVisible();
            await expect(decision(page).getByText(/Settings by meaning/)).toBeVisible();
        });
});
