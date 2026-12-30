import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';
import { degrees, PDFDocument, StandardFonts } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { stubBrowser } from './support';

const LOAD = { timeout: 60_000 };

async function lined(turn = 0) {
    const doc = await PDFDocument.create();
    const page = doc.addPage(turn ? [842, 595] : [595, 842]);
    const at = (x: number, y: number) => (turn ? { x: 842 - y, y: x } : { x, y });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const say = (text: string, x: number, y: number, size = 11) =>
        page.drawText(text, { ...at(x, y), size, font, rotate: degrees(turn) });
    const rule = (x1: number, y1: number, x2: number, y2: number) =>
        page.drawLine({ start: at(x1, y1), end: at(x2, y2), thickness: 0.8 });
    say('INVOICE', 50, 780, 22);
    rule(50, 770, 545, 770);
    say('Invoice number:', 50, 735);
    rule(140, 732, 290, 732);
    say('Date: ______________', 330, 735);
    say('Bill to:', 50, 700);
    const [top, step] = [620, 26];
    ['Description', 'Qty', 'Amount'].forEach((head, index) =>
        say(head, [55, 305, 425][index] ?? 0, top - 17),
    );
    for (let row = 0; row <= 3; row++) rule(50, top - row * step, 545, top - row * step);
    for (const x of [50, 300, 420, 545]) rule(x, top, x, top - 3 * step);
    say('Thank you for your business.', 50, 400);
    rule(50, 200, 220, 200);
    say('Signature', 50, 187, 9);
    page.setRotation(degrees(turn));
    return Buffer.from(await doc.save());
}

async function withFields() {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const form = doc.getForm();
    form.createTextField('Customer').addToPage(page, { x: 50, y: 700, width: 250, height: 22 });
    form.createCheckBox('Paid').addToPage(page, { x: 50, y: 650, width: 16, height: 16 });
    return Buffer.from(await doc.save());
}

async function plain() {
    const doc = await PDFDocument.create();
    doc.addPage([595, 842]);
    return Buffer.from(await doc.save());
}

async function open(page: Page, name: string, buffer: Buffer) {
    await page.goto('/tools/invoice-generator');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, LOAD);
    const picking = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Use my own PDF' }).click(LOAD);
    await (await picking).setFiles({ name, mimeType: 'application/pdf', buffer });
}

async function save(page: Page, item: string) {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const saving = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: item, exact: true }).click();
    const file = await saving;
    return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) };
}

async function wordsOf(bytes: Buffer) {
    const doc = await getDocument({ data: new Uint8Array(bytes) }).promise;
    const page = await doc.getPage(1);
    const { transform } = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    return items.flatMap((item) => {
        if (!('str' in item) || !item.str.trim()) return [];
        const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = transform as number[];
        const [x = 0, y = 0] = [item.transform[4] as number, item.transform[5] as number];
        return [{ text: item.str, x: a * x + c * y + e, y: b * x + d * y + f }];
    });
}

const FILLED: Record<string, string> = {
    'Invoice number': 'INV-77',
    Date: '23 Dec 2026',
    'Bill to': 'Acme Ltd',
    'Description 1': 'Design work',
    'Qty 1': '3',
    'Amount 1': '1,200.00',
    'Description 2': 'Hosting',
    'Qty 2': '12',
    'Amount 2': '180.00',
    Signature: 'Sam Lee',
};

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

for (const turn of [0, 90])
    test(`a printed form is filled in and downloaded, turned ${turn}`, async ({ page }) => {
        await open(page, 'my-invoice.pdf', await lined(turn));
        const panel = page.locator('[data-slot=inspector]');
        await expect(panel.getByText('0 of 10 filled')).toBeVisible(LOAD);
        for (const [label, value] of Object.entries(FILLED))
            await panel.getByRole('textbox', { name: label, exact: true }).fill(value);
        await expect(panel.getByText('10 of 10 filled')).toBeVisible();
        const done = await save(page, 'PDF .pdf');
        expect(done.name).toBe('my-invoice-filled.pdf');
        const words = await wordsOf(done.bytes);
        const place = (text: string) => words.find((one) => one.text === text);
        for (const value of Object.values(FILLED)) expect.soft(place(value), value).toBeTruthy();
        expect((await PDFDocument.load(done.bytes)).getForm().getFields()).toHaveLength(0);
        expect(Math.abs((place('INV-77')?.x ?? 0) - 140)).toBeLessThan(5);
        expect(Math.abs((place('INV-77')?.y ?? 0) - 106)).toBeLessThan(5);
        expect(Math.abs((place('1,200.00')?.x ?? 0) - 423)).toBeLessThan(5);
        expect(Math.abs((place('1,200.00')?.y ?? 0) - 265)).toBeLessThan(6);
        const empty = await save(page, 'Empty form to reuse .pdf');
        const form = (await PDFDocument.load(empty.bytes)).getForm();
        expect(form.getFields().map((field) => field.getName())).toEqual(
            expect.arrayContaining(Object.keys(FILLED)),
        );
        if (!turn) await page.screenshot({ path: 'test-results/own-pdf-1440.png' });
    });

test('a PDF with form fields is filled in, in any script', async ({ page }) => {
    await open(page, 'form.pdf', await withFields());
    const panel = page.locator('[data-slot=inspector]');
    await panel.getByRole('textbox', { name: 'Customer' }).fill('ঢাকা ট্রেডার্স', LOAD);
    await panel.getByRole('checkbox', { name: 'Paid' }).click();
    await expect(page.getByText('2 fields filled')).toBeVisible(LOAD);
    const done = await save(page, 'PDF .pdf');
    const doc = await PDFDocument.load(done.bytes);
    expect(doc.getForm().getFields()).toHaveLength(0);
    await page.screenshot({ path: 'test-results/own-pdf-form.png' });
});

test('a box can be drawn, filled and removed, and closing goes back', async ({ page }) => {
    await open(page, 'plain.pdf', await plain());
    await expect(page.getByText('No blanks were found on this PDF')).toBeVisible(LOAD);
    const stage = page.locator('[data-slot=area-marker]').first();
    const box = (await stage.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    await page.mouse.move(box.x + 60, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + 260, box.y + 84, { steps: 4 });
    await page.mouse.up();
    await page.getByRole('textbox', { name: 'Blank' }).fill('Hello');
    await expect(page.getByText('1 of 1 blank filled')).toBeVisible();
    const done = await save(page, 'PDF .pdf');
    expect((await wordsOf(done.bytes)).map((one) => one.text)).toEqual(['Hello']);
    await stage.locator('[data-area="0"]').click();
    await expect(page.getByRole('textbox', { name: 'Blank' })).toBeFocused();
    await page.getByRole('button', { name: 'Remove Blank' }).click();
    await expect(page.getByText('No blanks were found on this PDF')).toBeVisible();
    await page
        .getByRole('button', { name: /^(Close|Remove) / })
        .first()
        .click();
    await expect(page.getByRole('button', { name: 'Use my own PDF' })).toBeVisible();
});

test('it fits smaller screens', async ({ page }) => {
    const pdf = await lined();
    for (const width of [1200, 375]) {
        await page.setViewportSize({ width, height: 800 });
        await open(page, 'my-invoice.pdf', pdf);
        await expect(page.getByRole('textbox', { name: 'Bill to', exact: true })).toBeVisible(LOAD);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect.soft(over, String(width)).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `test-results/own-pdf-${width}.png` });
    }
    await page.getByRole('radio', { name: 'Page' }).click();
    await expect(page.locator('[data-area]').first()).toBeVisible();
    await page.screenshot({ path: 'test-results/own-pdf-375-page.png' });
    await page.locator('[data-area="0"]').click();
    await expect(page.getByRole('textbox', { name: 'Invoice number' })).toBeFocused();
});

test('a damaged PDF is explained and can be swapped', async ({ page }) => {
    await open(page, 'broken.pdf', Buffer.from('not a pdf'));
    await expect(page.getByRole('button', { name: 'Choose another' })).toBeVisible(LOAD);
    await page.screenshot({ path: 'test-results/own-pdf-broken.png' });
});
