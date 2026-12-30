import { readFileSync } from 'node:fs';

import { expect, test, type Browser, type Page } from '@playwright/test';

type Catalog = { groups: { id: string; sections: { tools: { id: string; name: string }[] }[] }[] };

const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')) as Catalog;

export const TEXT_TOOLS = (
    catalog.groups.find((group) => group.id === 'text')?.sections ?? []
).flatMap((section) => section.tools);

export const LOCAL_FILE_TOOLS = ['latex-editor', 'image-to-ascii-art', 'pdf-to-text'];

export const MODEL_TOOLS = [
    'translator',
    'group-lines-by-meaning',
    'find-similar-lines',
    'key-phrase-extractor',
];

export type Example = {
    input: unknown;
    inputKind: string;
    options: Record<string, unknown>;
    expected: string;
    plain: string;
    secret: boolean;
    varies: boolean;
    secrets: string[];
};

type Recorder = { copied: string[]; opened: string[]; printed: number };

declare global {
    interface Window {
        __test: Recorder;
    }
}

const hydration = new WeakMap<Page, string[]>();

export const hydrationWarnings = (page: Page) => hydration.get(page) ?? [];

export async function stubBrowser(page: Page) {
    if (!hydration.has(page)) {
        const seen: string[] = [];
        hydration.set(page, seen);
        page.on('console', (message) => {
            if (/hydrat/i.test(message.text())) seen.push(message.text());
        });
    }
    const visitor = [...test.info().titlePath.join()].reduce(
        (sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0,
        7,
    );
    await page.context().setExtraHTTPHeaders({
        'x-forwarded-for': `10.${(visitor >> 16) & 255}.${(visitor >> 8) & 255}.${visitor & 255}`,
    });
    await page.addInitScript(() => {
        const record: Recorder =
            window.top && window.top !== window && window.top.__test
                ? window.top.__test
                : { copied: [], opened: [], printed: 0 };
        window.__test = record;
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                writeText: async (text: string) => {
                    record.copied.push(String(text));
                },
                readText: async () => record.copied.at(-1) ?? '',
                write: async () => undefined,
                read: async () => [],
            },
        });
        window.open = (url?: string | URL) => {
            record.opened.push(String(url ?? ''));
            return null;
        };
        window.print = () => {
            record.printed += 1;
        };
        const frameWindow = Object.getOwnPropertyDescriptor(
            HTMLIFrameElement.prototype,
            'contentWindow',
        );
        Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
            configurable: true,
            get(this: HTMLIFrameElement) {
                const inner = frameWindow?.get?.call(this) as Window | null;
                if (inner)
                    inner.print = () => {
                        record.printed += 1;
                    };
                return inner;
            },
        });
        const click = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function stubbedClick(this: HTMLAnchorElement) {
            if (this.href.startsWith('mailto:')) {
                record.opened.push(this.href);
                return;
            }
            click.call(this);
        };
    });
    if (!process.env.MODELS)
        await page.route(/huggingface\.co|hf\.co|cdn-lfs/, (route) => route.abort());
}

export async function seedValues(page: Page, id: string, values: Record<string, unknown>) {
    const stored = Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
            key,
            Array.isArray(value) || (typeof value === 'object' && value !== null)
                ? JSON.stringify(value)
                : value,
        ]),
    );
    await page.addInitScript(
        ({ tool, kept }) => {
            if (sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            localStorage.setItem(
                'devtools.tool-values',
                JSON.stringify({ state: { tools: { [tool]: kept } }, version: 0 }),
            );
        },
        { tool: id, kept: stored },
    );
}

export async function exampleOf(page: Page, id: string): Promise<Example | null> {
    return page.evaluate(async (tool) => {
        const path = '/src/tools/index.ts';
        const { TOOLS } = await import(path);
        const definition = TOOLS[tool];
        const example = definition?.examples[0];
        if (!definition || !example) return null;
        const options = example.options as Record<string, unknown>;
        const defaults = definition.options.parse({});
        const plain = await Promise.resolve(
            definition.run(example.input, defaults, {
                signal: new AbortController().signal,
                progress: () => undefined,
            }),
        ).then(
            (result: unknown) => String(definition.emailText(result)),
            () => '',
        );
        return {
            plain,
            input: example.input,
            inputKind: definition.input,
            options,
            expected: definition.emailText(example.result),
            secret: definition.effects === 'secret',
            varies: Boolean(definition.varies),
            secrets: Object.entries(options)
                .filter(([key]) => /password|secret|key/i.test(key))
                .map(([, value]) => String(value)),
        };
    }, id);
}

export const main = (page: Page) => page.locator('[data-slot=workspace-main]');

export const awake = (page: Page) =>
    expect
        .poll(
            () =>
                page
                    .getByRole('textbox', { name: 'Message' })
                    .evaluate((box) => Object.keys(box).some((key) => key.startsWith('__react'))),
            { timeout: 45_000 },
        )
        .toBe(true);

export const taskButton = (page: Page, name: string) =>
    page.locator('[data-slot=task-bar]').getByRole('button', { name, exact: true });

export const inputFields = (page: Page) =>
    main(page).locator('textarea:not([readonly]), [contenteditable=true]');

export async function openTool(page: Page, id: string) {
    await page.goto(`/tools/${id}`);
    await expect(main(page)).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await page.keyboard.press('Escape');
}

export async function typeInput(page: Page, example: Example) {
    if (example.inputKind === 'none') return;
    const fields = inputFields(page);
    const values =
        typeof example.input === 'string'
            ? [example.input]
            : Object.values(example.input as Record<string, string>);
    for (const [at, value] of values.entries()) {
        const field = fields.nth(at);
        await field.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Delete');
        await page.keyboard.insertText(value);
    }
}

export const tidy = (text: string) =>
    text
        .replace(/\r/g, '')
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');

export async function copiedResult(page: Page) {
    await page.evaluate(() => {
        window.__test.copied = [];
        (document.activeElement as HTMLElement | null)?.blur();
    });
    await page.keyboard.press('Control+Shift+C');
    return page.evaluate(() => window.__test.copied.at(-1) ?? '');
}

export async function expectResult(page: Page, example: Example) {
    if (example.varies) {
        await expect.poll(async () => tidy(await copiedResult(page)).length).toBeGreaterThan(0);
        return;
    }
    await expect.poll(async () => tidy(await copiedResult(page))).toBe(tidy(example.expected));
}

export const recorded = (page: Page) => page.evaluate(() => window.__test);

export async function chooseMenuItem(page: Page, name: string) {
    const escaped = name
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await page
        .getByRole('menuitem', { name: new RegExp(`^${escaped}(\\s|$)`) })
        .first()
        .click();
}

export async function menuItems(page: Page) {
    return page.getByRole('menuitem').allInnerTexts();
}

export async function freshPage(browser: Browser) {
    const context = await browser.newContext({
        baseURL: `http://localhost:${process.env.PORT ?? 3310}`,
    });
    const page = await context.newPage();
    await stubBrowser(page);
    return page;
}

export const firstLines = (text: string, count = 2) =>
    tidy(text)
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, count);

type CountedRuns = { model: string; place: string; runs: number; tokens: number; ms: number };

export const modelRuns = (page: Page) =>
    page.evaluate(async () => {
        const known = await indexedDB.databases();
        if (!known.some(({ name }) => name === 'devtools-model-runs')) return [];
        const opening = indexedDB.open('devtools-model-runs');
        await new Promise((done) => (opening.onsuccess = done));
        const all = opening.result.transaction('hours').objectStore('hours').getAll();
        await new Promise((done) => (all.onsuccess = done));
        opening.result.close();
        return all.result as CountedRuns[];
    });

export async function recordWebm(page: Page) {
    let made = '';
    await expect(async () => {
        made = await recordOnce(page);
        expect(made.length).toBeGreaterThan(1000);
    }).toPass();
    return made;
}

async function recordOnce(page: Page) {
    return page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 90;
        const paint = canvas.getContext('2d');
        const stream = canvas.captureStream(25);
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        const parts: Blob[] = [];
        recorder.ondataavailable = (event) => parts.push(event.data);
        let frame = 0;
        const timer = setInterval(() => {
            frame += 1;
            if (!paint) return;
            paint.fillStyle = `hsl(${frame * 12} 80% 50%)`;
            paint.fillRect(0, 0, 160, 90);
        }, 40);
        recorder.start();
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const done = new Promise((resolve) => (recorder.onstop = resolve));
        recorder.stop();
        await done;
        clearInterval(timer);
        const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
        let text = '';
        for (const byte of bytes) text += String.fromCharCode(byte);
        return btoa(text);
    });
}
