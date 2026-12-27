import { expect, test, type Page } from '@playwright/test';

import { modelRuns, stubBrowser } from './support';

test.skip(!process.env.MODELS, 'downloads the real models (about 200 MB); run with MODELS=1');
test.describe.configure({ timeout: 240_000 });

const PHOTO =
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/President_Barack_Obama.jpg/330px-President_Barack_Obama.jpg';
const CATS = 'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/cats.jpg';
const SPEECH = 'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/jfk.wav';
const SLOW = { timeout: 150_000 };

type Upload = { name: string; mimeType: string; buffer: Buffer };

async function fetched(page: Page, url: string, name: string, mimeType: string): Promise<Upload> {
    const answer = await page.request.get(url);
    expect(answer.ok(), url).toBe(true);
    return { name, mimeType, buffer: await answer.body() };
}

const photo = (page: Page) => fetched(page, PHOTO, 'person.jpg', 'image/jpeg');
const speech = (page: Page) => fetched(page, SPEECH, 'speech.wav', 'audio/wav');

async function drawn(page: Page, html: string) {
    const paper = await page.context().newPage();
    await paper.setViewportSize({ width: 1000, height: 500 });
    await paper.setContent(html);
    return paper;
}

async function scan(page: Page): Promise<Upload> {
    const paper = await drawn(
        page,
        '<body style="margin:60px;font:48px Arial">Invoice number 4821<br>Total due 950 dollars',
    );
    const buffer = await paper.screenshot();
    await paper.close();
    return { name: 'scan.png', mimeType: 'image/png', buffer };
}

async function pdfOf(page: Page, { mimeType, buffer }: Upload): Promise<Upload> {
    const source = `data:${mimeType};base64,${buffer.toString('base64')}`;
    const paper = await drawn(page, `<img src="${source}" style="width:600px">`);
    const pdf = await paper.pdf();
    await paper.close();
    return { name: 'pages.pdf', mimeType: 'application/pdf', buffer: pdf };
}

async function openWith(page: Page, id: string, file: Upload) {
    await page.goto(`/tools/${id}`);
    await page.waitForLoadState('networkidle');
    const chooser = page.waitForEvent('filechooser');
    await page
        .getByRole('button', { name: /^Choose / })
        .first()
        .click();
    await (await chooser).setFiles(file);
}

async function acceptDownload(page: Page) {
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Download' }).click();
    await expect(dialog).toBeHidden(SLOW);
}

async function expectCounted(page: Page, model: string, places: string[], tokens = false) {
    await expect
        .poll(async () => {
            const rows = (await modelRuns(page)).filter((row) => row.model === model);
            return [...new Set(rows.map((row) => row.place))].sort();
        })
        .toEqual([...places].sort());
    for (const row of await modelRuns(page)) {
        expect(row.ms).toBeGreaterThan(0);
        expect(row.tokens > 0).toBe(tokens);
    }
}

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
    await page.context().setExtraHTTPHeaders({});
});

for (const [id, status, model] of [
    ['remove-background', 'Background removed', 'modnet'],
    ['portrait-background-blur', 'Background blurred', 'depth-anything-v2-small'],
    ['upscale-image', 'Enlarged 2×', 'swin2SR-lightweight-x2-64'],
] as const)
    test(`${id} runs its model on a photo`, async ({ page }) => {
        await openWith(page, id, await photo(page));
        await acceptDownload(page);
        await expect(page.getByText(status)).toBeVisible(SLOW);
        await expectCounted(page, model, [id]);
    });

test('the face finder covers a face in a photo and in a PDF', async ({ page }) => {
    const person = await photo(page);
    await openWith(page, 'blur-and-redact', person);
    await page.getByRole('checkbox', { name: 'Find faces' }).click();
    await acceptDownload(page);
    await expect(page.getByText('1 face covered')).toBeVisible(SLOW);
    await openWith(page, 'redact-pdf', await pdfOf(page, person));
    await page.getByRole('button', { name: 'Find faces' }).click();
    await expect(page.getByText('1 face marked')).toBeVisible(SLOW);
    await expectCounted(page, 'face-finder', ['blur-and-redact', 'redact-pdf']);
});

test('the image analyzer names objects in a picture and edits by them', async ({ page }) => {
    const cats = await fetched(page, CATS, 'cats.jpg', 'image/jpeg');
    await openWith(page, 'image-viewer', cats);
    await page.getByRole('checkbox', { name: 'Find objects' }).click();
    await acceptDownload(page);
    await expect(page.getByText(/^\d+ objects found$/)).toBeVisible(SLOW);
    await expect(page.locator('[data-slot="found-outlines"] polygon').first()).toBeAttached();
    await expect(page.getByText('Alt text draft', { exact: true })).toBeVisible();
    await openWith(page, 'photo-editor', cats);
    await page.getByRole('button', { name: 'Objects', exact: true }).click();
    const act = async (name: string) => {
        await page.getByRole('combobox', { name: 'Object action' }).click();
        await page.getByRole('option', { name, exact: true }).click();
    };
    await act('Crop to object');
    await expect(page.getByText('Edited · 1 object picked')).toBeVisible(SLOW);
    const things = page.getByRole('checkbox', { name: /% sure$/ });
    await things.first().click();
    await things.last().click();
    const cropped = page.getByText(/^(?!640 × 480)\d+ × \d+ px$/);
    await expect(cropped.first()).toBeVisible(SLOW);
    await act('Blur background');
    await expect(cropped).toHaveCount(0, SLOW);
    await expect(page.getByText('Object strength')).toBeVisible();
    await things.last().click();
    await expect(page.getByText('Pick objects in the side panel')).toBeVisible(SLOW);
    await expectCounted(page, 'mirage', ['image-viewer', 'photo-editor']);
});

test('the text reader reads a picture, a scan and a scanned page', async ({ page }) => {
    const picture = await scan(page);
    await openWith(page, 'image-to-text', picture);
    await acceptDownload(page);
    await expect(page.getByText(/Invoice number 4821/).first()).toBeVisible(SLOW);
    const paper = await pdfOf(page, picture);
    await openWith(page, 'ocr-pdf', paper);
    await expect(page.getByText('7 words can be searched')).toBeVisible(SLOW);
    await openWith(page, 'pdf-to-text', paper);
    await page.getByRole('combobox', { name: 'Read text' }).click();
    await page.getByRole('option', { name: 'Scanned pages too' }).click();
    await expect(page.getByText(/Invoice number 4821/).first()).toBeVisible(SLOW);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expectCounted(page, 'text-reader', ['image-to-text', 'ocr-pdf', 'pdf-to-text']);
});

test('the speech model writes down a recording', async ({ page }) => {
    await openWith(page, 'speech-to-text', await speech(page));
    await acceptDownload(page);
    await expect(page.getByText(/ask not what your country can do for you/i)).toBeVisible(SLOW);
    await expectCounted(page, 'whisper-tiny', ['speech-to-text'], true);
});

test('the voice typing model hears the microphone in the chat and in search', async ({ page }) => {
    const { buffer } = await speech(page);
    await page.addInitScript((sound) => {
        navigator.mediaDevices.getUserMedia = async () => {
            const context = new AudioContext();
            const bytes = Uint8Array.from(atob(sound), (char) => char.charCodeAt(0));
            const source = context.createBufferSource();
            source.buffer = await context.decodeAudioData(bytes.buffer);
            const out = context.createMediaStreamDestination();
            source.connect(out);
            source.start();
            return out.stream;
        };
    }, buffer.toString('base64'));
    const stop = page.getByRole('button', { name: 'Stop and use what you said' });
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Speak instead' }).click();
    await acceptDownload(page);
    if (!(await stop.isVisible()))
        await page.getByRole('button', { name: 'Speak instead' }).click();
    await expect(stop).toBeVisible(SLOW);
    await page.waitForTimeout(11_500);
    await stop.click();
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue(
        /what your country can do/i,
        SLOW,
    );
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Search by voice' }).first().click();
    await expect(stop).toBeVisible(SLOW);
    await page.waitForTimeout(11_500);
    await stop.click();
    await expect(page.getByRole('combobox').first()).toHaveValue(/your country/i, SLOW);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expectCounted(page, 'moonshine-base-ONNX', ['AI workspace', 'Search'], true);
});

test('search by meaning finds a tool from a description', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByRole('combobox', { name: 'Search tools' }).fill('hide who is in my picture');
    await page.getByRole('option', { name: /^Search by meaning/ }).click();
    await acceptDownload(page);
    await expect(page.getByRole('option', { name: /redact|blur|pixelate/i }).first()).toBeVisible(
        SLOW,
    );
});

test('a model downloaded in Settings is used by its tool without asking, until it is removed', async ({
    page,
}) => {
    const card = (name: string) =>
        page.locator('div.group', { has: page.getByText(name, { exact: true }) }).last();
    await page.goto('/settings?section=models');
    await page.waitForLoadState('networkidle');
    for (const name of ['Background remover', 'Text reader']) {
        await card(name).getByRole('button', { name: 'Download' }).click();
        await expect(card(name).getByRole('button', { name: 'Remove', exact: true })).toBeVisible(
            SLOW,
        );
    }
    await openWith(page, 'remove-background', await photo(page));
    await expect(page.getByText('Background removed')).toBeVisible(SLOW);
    await openWith(page, 'image-to-text', await scan(page));
    await expect(page.getByText(/Invoice number 4821/).first()).toBeVisible(SLOW);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.goto('/settings?section=models');
    await card('Text reader').getByRole('button', { name: 'Remove', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(card('Text reader').getByRole('button', { name: 'Download' })).toBeVisible();
    await openWith(page, 'image-to-text', await scan(page));
    await expect(page.getByRole('alertdialog')).toBeVisible();
});
