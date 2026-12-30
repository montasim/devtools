import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const ID = 'find-photos-of-a-person';
const PORTRAIT =
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/President_Barack_Obama.jpg/330px-President_Barack_Obama.jpg';
const SLOW = { timeout: 60_000 };

type Upload = { name: string; mimeType: string; buffer: Buffer };

async function choose(page: Page, name: string, files: Upload | Upload[]) {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name, exact: true }).first().click();
    await (await chooser).setFiles(files);
}

async function scene(page: Page, html: string): Promise<Buffer> {
    const paper = await page.context().newPage();
    await paper.setViewportSize({ width: 900, height: 600 });
    await paper.setContent(`<body style="margin:0;background:#598">${html}`);
    const picture = await paper.screenshot();
    await paper.close();
    return picture;
}

const png = (name: string, buffer: Buffer): Upload => ({ name, mimeType: 'image/png', buffer });

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
    await page.goto(`/tools/${ID}`);
    await page.waitForLoadState('networkidle');
});

test('it asks for the photos, then the person, then the model', async ({ page }) => {
    await expect(page.getByText('1. Add the photos to search')).toBeVisible();
    await choose(page, 'Choose photos', {
        name: 'notes.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('notes'),
    });
    await expect(page.getByText('No photos here')).toBeVisible();
    const view = png('view.png', await scene(page, ''));
    await choose(page, 'Choose photos', [view, { ...view, name: 'view-2.png' }]);
    await expect(page.getByText('2. Add one photo of the person to find')).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Strictness' })).toBeVisible();
    await choose(page, 'Choose the person’s photo', view);
    await expect(page.getByRole('alertdialog')).toContainText('Download the face matcher?');
});

test('the side panel takes the photos and the person from the start', async ({ page }) => {
    const panel = page.getByRole('complementary', { name: 'Settings' });
    const pick = async (name: string, files: Upload | Upload[]) => {
        const chooser = page.waitForEvent('filechooser');
        await panel.getByRole('button', { name, exact: true }).click();
        await (await chooser).setFiles(files);
    };
    const view = png('view.png', await scene(page, ''));
    await expect(panel.getByText('0 of 2 done')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Choose folder' })).toBeVisible();
    await pick('Choose the person’s photo', { ...view, name: 'me.png' });
    await expect(panel.getByText('1 of 2 done')).toBeVisible();
    await expect(panel.getByText('me.png')).toBeVisible();
    await pick('Choose photos', [view, { ...view, name: 'view-2.png' }]);
    await expect(page.getByText('The photos and the person are ready')).toBeAttached();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Not now' }).click();
    await expect(panel.getByText('2 of 2 done')).toBeVisible();
    await expect(panel.getByText('2 photos')).toBeVisible();
    await page
        .getByRole('button', { name: /^(Close|Remove) / })
        .first()
        .click();
    await expect(panel.getByText('0 of 2 done')).toBeVisible();
    await pick('Choose photos', view);
    await expect(panel.getByText('1 of 2 done')).toBeVisible();
});

test('it marks a person in photos and saves the untouched files', async ({ page }) => {
    test.skip(!process.env.MODELS, 'downloads the real model (39 MB); run with MODELS=1');
    test.setTimeout(150_000);
    const answer = await page.request.get(PORTRAIT);
    expect(answer.ok()).toBe(true);
    const portrait = await answer.body();
    const source = `data:image/jpeg;base64,${portrait.toString('base64')}`;
    const tilted = await scene(
        page,
        `<img src="${source}" style="height:420px;margin:90px 300px;transform:rotate(12deg)">`,
    );
    const nobody = png('nobody.png', await scene(page, ''));
    await choose(page, 'Choose photos', [
        png('tilted.png', tilted),
        nobody,
        { ...nobody, name: 'broken.png', buffer: Buffer.from('broken') },
    ]);
    await choose(page, 'Choose the person’s photo', nobody);
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Download' }).click();
    await expect(page.getByText('No face found in the photo of the person')).toBeVisible(SLOW);
    await expect(dialog).toBeHidden();
    await choose(page, 'Choose the person’s photo', {
        name: 'person.jpg',
        mimeType: 'image/jpeg',
        buffer: portrait,
    });
    await expect(page.getByText('Found in 1 of 3 photos')).toBeVisible(SLOW);
    await expect(page.getByText('Can’t be opened · 1')).toBeVisible();
    const middle = await page.locator('[data-slot=canvas] [data-slot=thumb]').evaluate((thumb) => {
        const at = (slot: string) =>
            thumb.querySelector(`[data-slot=${slot}]`)?.getBoundingClientRect() ?? new DOMRect();
        const [picture, mark] = [at('thumb-picture'), at('thumb-mark')];
        return {
            x: (mark.x + mark.width / 2 - picture.x) / picture.width,
            y: (mark.y + mark.height / 2 - picture.y) / picture.height,
        };
    });
    expect(middle.x).toBeCloseTo(0.55, 1);
    expect(middle.y).toBeLessThan(0.45);

    await page.locator('[data-slot=canvas] [data-slot=thumb]').click();
    await expect(page.locator('[data-slot=found-outlines] rect')).toBeAttached();
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const saving = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: 'This photo' }).click();
    const saved = await (await saving).createReadStream();
    const parts: Buffer[] = [];
    for await (const part of saved) parts.push(part as Buffer);
    expect(Buffer.concat(parts).equals(tilted)).toBe(true);
    await page.getByRole('button', { name: 'All photos' }).click();
    const photos = page.locator('[data-slot=canvas] [data-slot=thumb]');
    await expect(photos).toHaveCount(1);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose photos', exact: true }).click();
    await (
        await chooser
    ).setFiles(Array.from({ length: 12 }, (_, index) => png(`party-${index}.png`, tilted)));
    await expect(page.locator('[data-slot=thumb-skeleton]')).toHaveCount(12);
    await expect(photos).toHaveCount(0);
    await expect(page.getByText(/^\d+ of 12$/)).toBeVisible(SLOW);
    await expect(photos).toHaveCount(12, SLOW);
    await expect(page.locator('[data-slot=thumb-skeleton]')).toHaveCount(0);
    const stage = page.locator('[data-slot=image-stage] img');
    const named = (index: number) => photos.nth(index).getAttribute('data-name');
    const [first, second, last] = [await named(0), await named(1), await named(11)];
    await photos.first().click();
    await expect(page.getByText('1 of 12', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Previous photo' })).toBeDisabled();
    await page.getByRole('button', { name: 'Next photo' }).click();
    await expect(stage).toHaveAttribute('alt', second ?? '');
    await page.keyboard.press('ArrowLeft');
    await expect(stage).toHaveAttribute('alt', first ?? '');
    for (let step = 0; step < 11; step++) await page.keyboard.press('ArrowRight');
    await expect(stage).toHaveAttribute('alt', last ?? '');
    await expect(page.getByRole('button', { name: 'Next photo' })).toBeDisabled();
    await page.getByRole('slider', { name: 'Strictness' }).press('ArrowLeft');
    await expect(stage).toHaveAttribute('alt', last ?? '');
    await page.getByRole('button', { name: 'All photos' }).click();
    await expect(photos).toHaveCount(12);
    const again = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose photos', exact: true }).click();
    await (
        await again
    ).setFiles([
        png('tilted.png', tilted),
        nobody,
        { ...nobody, name: 'broken.png', buffer: Buffer.from('broken') },
    ]);
    await expect(page.getByText('Found in 1 of 3 photos')).toBeVisible(SLOW);

    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Save to Library' }).click();
    await page.goto('/library');
    await page.waitForLoadState('networkidle');
    await page.getByText('3 files').first().click();
    await page.getByRole('button', { name: /^Open in/ }).click();
    await expect(page.getByText('Saved report · read-only')).toBeVisible();
    await expect(page.getByText(/^tilted\.png · likeness \d+$/)).toBeVisible();
});

test('the AI workspace shows the photos it found and downloads them', async ({ page }) => {
    test.skip(!process.env.MODELS, 'downloads the real model (39 MB); run with MODELS=1');
    test.setTimeout(150_000);
    const answer = await page.request.get(PORTRAIT);
    expect(answer.ok()).toBe(true);
    const portrait = await answer.body();
    const jpeg = (name: string): Upload => ({ name, mimeType: 'image/jpeg', buffer: portrait });
    await page.goto('/ai');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, SLOW);
    await page.waitForLoadState('networkidle');
    await choose(page, 'Add files', [
        jpeg('party.jpg'),
        png('view.png', await scene(page, '')),
        jpeg('beach.jpg'),
    ]);
    await page.getByRole('textbox', { name: 'Message' }).fill('which photos am I in?');
    await page.keyboard.press('Enter');
    await choose(page, 'Choose the person’s photo', jpeg('me.jpg'));
    await page.getByRole('alertdialog').getByRole('button', { name: 'Download' }).click();
    await expect(page.getByText('Found in 2 of 3 photos')).toBeVisible(SLOW);
    await expect(page.getByText(/Still needed/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Send to chat' }).click();
    await expect(page.getByText('Found in 2 of 3 photos')).toBeVisible(SLOW);
    await expect(page.locator('[data-slot=chat-pictures] figure')).toHaveCount(2);
    const saving = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Found photos (.zip)' }).click();
    expect((await saving).suggestedFilename()).toBe('found-photos.zip');
});
