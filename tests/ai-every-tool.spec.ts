import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { chatMessage, decidedTool } from '@/components/app-pages/chat-thread';
import { calcResult } from '@/lib/calc-results';
import { ALL_TOOLS } from '@/lib/catalog';
import { settingsFor } from '@/lib/tool-settings';
import { calcTools } from '@/tools/calc';
import { TOOLS } from '@/tools';

import CALCULATORS from './calculators-in-words.json' with { type: 'json' };
import { awake, stubBrowser } from './support';

const textFor = (id: string) => {
    const input = TOOLS[id]?.input === 'text' ? TOOLS[id].examples[0]?.input : '';
    return typeof input === 'string' ? input : '';
};

test('every tool is reached by picking it and by its name, and its text runs', () => {
    const wrong = ALL_TOOLS.flatMap(({ tool: { id, name } }) => {
        const text = textFor(id);
        return [
            { said: text, chosen: id },
            { said: text ? `${name}:\n${text}` : name, chosen: undefined },
        ].flatMap(({ said, chosen }) => {
            const message = chatMessage(said, [], chosen);
            const { runs, request, asks } = decidedTool(message);
            const how = `${id}${chosen ? ' picked' : ' named'}`;
            if (message.hits[0] !== id) return [`${how} → ${message.hits[0] ?? 'nothing'}`];
            if (!text) return [];
            if (!runs && !asks.length) return [`${how} does not run`];
            return request.text === text.replace(/\s+$/, '') ? [] : [`${how} changes the text`];
        });
    });
    expect(wrong).toEqual([]);
});

test('a calculator without its numbers opens instead of failing', () => {
    const said = (text: string, chosen?: string) => decidedTool(chatMessage(text, [], chosen));
    expect(calcTools.length).toBeGreaterThan(80);
    expect(said('', 'weight-converter')).toMatchObject({ id: 'weight-converter', runs: false });
    for (const [text, values] of [
        ['5 km to miles', { value: 5, from: 'Kilometers', to: 'Miles' }],
        ['convert 70 kg to lbs', { value: 70, from: 'Kilograms', to: 'Pounds' }],
        ['30 celsius to fahrenheit', { value: 30, from: 'Celsius', to: 'Fahrenheit' }],
        ['100 km/h to mph', { value: 100, from: 'Kilometers per hour', to: 'Miles per hour' }],
        ['100 mb to gb', { value: 100, unit: 'mb' }],
    ] as const)
        expect(said(text), text).toMatchObject({ runs: true, values });
    expect(said('30 C to F', 'temperature-converter')).toMatchObject({
        runs: true,
        values: { value: 30, from: 'Celsius', to: 'Fahrenheit' },
    });
    expect(said('what is 15 percent of 200').runs).toBe(true);
});

const decide = (text: string, chosen?: string) => decidedTool(chatMessage(text, [], chosen));

test('a calculator takes its numbers from a sentence', () => {
    const answers = CALCULATORS.map(([id = '', ask = '']) => {
        const { runs, values, asks } = decide(ask, id);
        const start = Object.fromEntries(
            (settingsFor(id, '')?.f ?? []).map((field) => [field.key, field.i]),
        );
        const all = { ...start, ...values } as Parameters<typeof calcResult>[1];
        return [id, ask, runs ? calcResult(id, all)?.value : `needs ${asks.join(', ')}`];
    });
    expect(answers).toEqual(CALCULATORS);
    expect(new Set(CALCULATORS.map(([id]) => id)).size).toBeGreaterThan(75);
});

test('a sentence with numbers finds its calculator by itself', () => {
    const others = CALCULATORS.filter(([id, ask = '']) => chatMessage(ask, []).hits[0] !== id).map(
        ([, ask]) => ask,
    );
    expect(others).toEqual(['log2(1024)', 'round 45 to 4px grid', 'ratio 16:9 = 1920']);
});

test('numbers that do not clearly fit are left for the user', () => {
    for (const [ask, id, asks] of [
        ['bmi 70 kg', 'bmi-calculator', ['Height']],
        ['loan 5% for 3 years', 'loan-calculator', ['Loan amount']],
        ['gcd of 12, 18 and 24', 'gcd-and-lcm-calculator', ['First integer', 'Second integer']],
        ['born on 03/04/1990', 'age-calculator', ['Birth date']],
    ] as const)
        expect(decide(ask, id), ask).toMatchObject({ id, runs: false, asks });
});

test('a filter, path, pattern or search in the message runs, and a missing one is named', () => {
    const json = '{"items":[{"name":"a"}]}';
    for (const [ask, id, values] of [
        [
            `run jq .items[] | .name on this:\n${json}`,
            'jq-playground',
            { filter: '.items[] | .name' },
        ],
        [
            `run the JSONPath $.items[*].name on this:\n${json}`,
            'jsonpath-tester',
            { path: '$.items[*].name' },
        ],
        ['regex tester /\\d+/gi:\na 12 b 3', 'regex-tester', { pattern: '\\d+', flags: 'gi' }],
        [
            'find cat and replace with dog:\nthe cat',
            'find-and-replace',
            { pattern: 'cat', replace: 'dog' },
        ],
    ] as const)
        expect(decide(ask), ask).toMatchObject({ id, runs: true, values });
    for (const [ask, id, asks] of [
        [`jq playground:\n${json}`, 'jq-playground', ['jq filter']],
        [`jsonpath tester:\n${json}`, 'jsonpath-tester', ['JSONPath']],
        ['regex tester:\nabc', 'regex-tester', ['Pattern']],
        ['find and replace:\nthe cat', 'find-and-replace', ['Pattern']],
        ['encrypt text: hello', 'encrypt-text', ['Password']],
        ['decrypt text: abcd', 'decrypt-text', ['Password']],
        [
            'webhook signature checker:\n{"a":1}',
            'webhook-signature-checker',
            ['Signing secret', 'Request headers'],
        ],
    ] as const)
        expect(decide(ask), ask).toMatchObject({ id, runs: false, asks });
    for (const id of ['form-builder', 'resume-builder'])
        expect(decide('', id)).toMatchObject({ id, runs: false });
});

const drop = (page: Page, name: string, type: string, body: Buffer) =>
    page.waitForFunction(
        ([file, kind, bytes]) => {
            const data = new DataTransfer();
            const raw = Uint8Array.from(atob(bytes ?? ''), (char) => char.charCodeAt(0));
            data.items.add(new File([raw], file ?? '', { type: kind }));
            return !window.dispatchEvent(
                new DragEvent('drop', { dataTransfer: data, cancelable: true }),
            );
        },
        [name, type, body.toString('base64')],
    );

async function choose(page: Page, name: string) {
    const box = page.getByRole('textbox', { name: 'Message' });
    await box.click();
    await box.pressSequentially(`@${name}`);
    await page.getByRole('option', { name }).first().click();
}

const send = (page: Page) => page.getByRole('button', { name: 'Send', exact: true }).click();

async function openChat(page: Page) {
    await stubBrowser(page);
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await awake(page);
}

const newChat = (page: Page) =>
    page.getByRole('button', { name: 'New chat', exact: true }).first().click();

async function ask(page: Page, text: string) {
    await page.getByRole('textbox', { name: 'Message' }).fill(text);
    await send(page);
}

test('the chat shows the answer, or names what the tool still needs', async ({ page }) => {
    await openChat(page);
    await newChat(page);
    await ask(page, 'bmi 70 kg 175 cm');
    await expect(page.getByText('22.9').first()).toBeVisible();
    await newChat(page);
    await ask(page, 'encrypt text: hello');
    await expect(page.getByText('Still needed in the tool: Password')).toBeVisible();
    await expect(page.getByText(/couldn’t run/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
    await expect(page.locator('main').getByText('hello', { exact: true }).last()).toBeVisible();
});

test('a browser without a translator is offered the downloaded model', async ({ page }) => {
    await page.addInitScript(() => Reflect.deleteProperty(globalThis, 'Translator'));
    await openChat(page);
    await newChat(page);
    await ask(page, 'translate to French: good morning');
    await expect(page.getByText(/Download the translation model/).first()).toBeVisible();
    await expect(page.getByText(/Language not available/)).toHaveCount(0);
});

test.describe('with the real models', () => {
    test.skip(!process.env.MODELS, 'downloads the real models (about 170 MB); run with MODELS=1');
    test.describe.configure({ timeout: 240_000 });
    const SLOW = { timeout: 150_000 };
    const DOCS = 'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main';
    const PERSON =
        'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/President_Barack_Obama.jpg/330px-President_Barack_Obama.jpg';

    const acceptDownload = (page: Page) =>
        expect(() =>
            page
                .getByRole('button', { name: 'Download', exact: true })
                .first()
                .click({ timeout: 2000 }),
        ).toPass({ timeout: 30_000 });

    async function askWith(page: Page, text: string, url: string, name: string, type: string) {
        const answer = await page.request.get(url);
        expect(answer.ok(), url).toBe(true);
        await openChat(page);
        await page.context().setExtraHTTPHeaders({});
        await newChat(page);
        await drop(page, name, type, await answer.body());
        await ask(page, text);
        await acceptDownload(page);
    }

    for (const [text, done] of [
        ['remove the background', 'Background removed'],
        ['blur the background of this portrait', 'Background blurred'],
        ['upscale this photo', 'Enlarged 2×'],
        ['blur the faces', '1 face covered'],
    ] as const)
        test(`the chat runs “${text}” on an attached photo`, async ({ page }) => {
            await askWith(page, text, PERSON, 'person.jpg', 'image/jpeg');
            await expect(page.getByText(done).first()).toBeVisible(SLOW);
        });

    test('the chat writes down an attached recording', async ({ page }) => {
        await askWith(page, 'transcribe this', `${DOCS}/jfk.wav`, 'speech.wav', 'audio/wav');
        await expect(page.getByText(/what your country can do for you/i).first()).toBeVisible(SLOW);
    });

    test('the chat reads the text in an attached picture', async ({ page, context }) => {
        const paper = await context.newPage();
        await paper.setViewportSize({ width: 1000, height: 500 });
        await paper.setContent('<body style="margin:60px;font:48px Arial">Invoice number 4821');
        const picture = await paper.screenshot();
        await paper.close();
        await openChat(page);
        await newChat(page);
        await drop(page, 'scan.png', 'image/png', picture);
        await ask(page, 'read the text in this image');
        await acceptDownload(page);
        await expect(page.getByText(/Invoice number 4821/).first()).toBeVisible(SLOW);
    });

    test('the chat groups lines by meaning', async ({ page }) => {
        await openChat(page);
        await newChat(page);
        await ask(
            page,
            'group lines by meaning:\nThe cat sat on the mat\nA cat was sitting on the mat\nStock prices fell sharply today\nShare prices dropped sharply today',
        );
        await acceptDownload(page);
        await expect(page.getByText(/Group lines by meaning · ran on/).first()).toBeVisible(SLOW);
    });
});

test('an attached photo opens in the photo tool that was picked', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await awake(page);
    for (const name of ['Meme generator', 'Image QR code scanner']) {
        await page.getByRole('button', { name: 'New chat', exact: true }).first().click();
        await choose(page, name);
        await drop(page, 'icon.png', 'image/png', readFileSync('public/icon-192.png'));
        await send(page);
        await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
        await expect(page.getByText(/Add a photo to start|Drop a QR image/)).toHaveCount(0);
    }
});

test('the same words start a new chat each time', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await awake(page);
    for (let time = 1; time <= 3; time += 1) {
        await page.getByRole('button', { name: 'New chat', exact: true }).first().click();
        await page.getByRole('textbox', { name: 'Message' }).fill('Sort lines: b, a');
        await send(page);
        await expect(page.getByRole('region', { name: 'How it decided' })).toHaveCount(1);
    }
});
