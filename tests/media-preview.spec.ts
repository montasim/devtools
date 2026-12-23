import { expect, test, type Page } from '@playwright/test';

import { main, openTool, stubBrowser } from './support';

function wav(seconds: number, rate = 8000) {
    const count = seconds * rate;
    const data = Buffer.alloc(44 + count * 2);
    data.write('RIFF', 0);
    data.writeUInt32LE(36 + count * 2, 4);
    data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16);
    data.writeUInt16LE(1, 20);
    data.writeUInt16LE(1, 22);
    data.writeUInt32LE(rate, 24);
    data.writeUInt32LE(rate * 2, 28);
    data.writeUInt16LE(2, 32);
    data.writeUInt16LE(16, 34);
    data.write('data', 36);
    data.writeUInt32LE(count * 2, 40);
    for (let i = 0; i < count; i++) {
        const tone = i >= count / 2 ? 0.8 * Math.sin((2 * Math.PI * 440 * i) / rate) : 0;
        data.writeInt16LE(Math.round(tone * 32767), 44 + i * 2);
    }
    return data;
}

async function choose(
    page: Page,
    action: string,
    file: { name: string; mimeType: string; buffer: Buffer },
) {
    const chooser = page.waitForEvent('filechooser');
    await main(page).getByRole('button', { name: action }).click();
    await (await chooser).setFiles(file);
}

async function recordWebm(page: Page) {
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

const timecode = (page: Page) => main(page).getByText(/^\d+:\d\d\.\d+ \/ \d+:\d\d\.\d+$/);

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test('the audio trimmer plays, seeks and draws the real file', async ({ page }) => {
    await openTool(page, 'audio-trimmer');
    await choose(page, 'Choose audio', {
        name: 'tone.wav',
        mimeType: 'audio/wav',
        buffer: wav(2),
    });
    await expect(timecode(page)).toHaveText('0:00.0 / 0:02.0');
    await expect(page.locator('[data-slot=task-bar]')).toContainText('tone.wav');

    const bars = page.locator('[data-slot=waveform] i');
    await expect(bars).toHaveCount(180);
    const heights = await bars.evaluateAll((all) =>
        all.map((bar) => parseFloat((bar as HTMLElement).style.height)),
    );
    const quiet = Math.max(...heights.slice(5, 85));
    const loud = Math.min(...heights.slice(95, 175));
    expect(quiet, 'the silent half is flat').toBeLessThanOrEqual(2);
    expect(loud, 'the tone half is tall').toBeGreaterThan(80);

    await main(page).getByRole('button', { name: 'Play' }).click();
    await expect(main(page).getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect.poll(async () => timecode(page).textContent()).not.toMatch(/^0:00\.0 /);
    await main(page).getByRole('button', { name: 'Pause' }).click();

    const seek = main(page).getByRole('slider', { name: 'Seek' });
    const box = await seek.boundingBox();
    if (!box) throw new Error('the waveform has no size');
    await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2);
    await expect(timecode(page)).toHaveText(/^0:01\.[45] \/ 0:02\.0$/);
    await expect(seek).toHaveAttribute('aria-valuenow', /^7[45]$/);

    await seek.focus();
    await page.keyboard.press('Home');
    await expect(timecode(page)).toHaveText('0:00.0 / 0:02.0');
    await page.keyboard.press(' ');
    await expect(main(page).getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.keyboard.press(' ');
    await expect(main(page).getByRole('button', { name: 'Play' })).toBeVisible();
});

test('a file the browser cannot play says so in plain words', async ({ page }) => {
    await openTool(page, 'audio-trimmer');
    await choose(page, 'Choose audio', {
        name: 'broken.flac',
        mimeType: 'audio/flac',
        buffer: Buffer.from('not really audio at all'),
    });
    await expect(main(page)).toContainText(
        'isn’t audio or video this page knows, or it is damaged',
    );
});

test('the video trimmer plays the real video with its length', async ({ page }) => {
    await openTool(page, 'trim-video');
    const recorded = await recordWebm(page);
    await choose(page, 'Choose video', {
        name: 'clip.webm',
        mimeType: 'video/webm',
        buffer: Buffer.from(recorded, 'base64'),
    });
    const video = main(page).locator('video');
    await expect(video).toBeVisible();
    await expect
        .poll(() => video.evaluate((node: HTMLVideoElement) => node.duration))
        .toBeGreaterThan(1.2);
    expect(await video.evaluate((node: HTMLVideoElement) => node.duration)).toBeLessThan(1.9);
    await expect(timecode(page)).toHaveText(/^0:00\.00 \/ 0:01\.[2-8]\d$/);
    await main(page).getByRole('button', { name: 'Play' }).click();
    await expect
        .poll(() =>
            video.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0),
        )
        .toBe(true);
    await expect.poll(async () => timecode(page).textContent()).not.toMatch(/^0:00\.00 /);
});

const AUDIO_TOOLS = [
    'speech-to-text',
    'audio-inspector',
    'waveform-viewer',
    'audio-spectrogram',
    'change-audio-volume',
    'audio-fade',
    'change-audio-speed',
    'change-tempo',
    'pitch-shifter',
    'reverse-audio',
    'normalize-audio',
    'remove-silence',
    'stereo-to-mono',
    'audio-to-wav-converter',
    'audio-joiner',
];

const VIDEO_TOOLS = [
    'video-metadata',
    'video-frame-extractor',
    'video-thumbnails',
    'video-to-gif',
    'extract-audio-from-video',
    'crop-video',
    'compress-video',
    'resize-video',
    'remove-audio-from-video',
    'rotate-video',
    'change-video-speed',
    'video-converter',
    'video-metadata-cleaner',
];

for (const id of AUDIO_TOOLS)
    test(`${id} opens and plays the real audio`, async ({ page }) => {
        await openTool(page, id);
        await choose(page, 'Choose audio', {
            name: 'tone.wav',
            mimeType: 'audio/wav',
            buffer: wav(2),
        });
        if (id === 'speech-to-text') await page.getByRole('button', { name: 'Not now' }).click();
        await expect(timecode(page)).toHaveText('0:00.0 / 0:02.0');
        await main(page).getByRole('button', { name: 'Play' }).click();
        await expect.poll(async () => timecode(page).textContent()).not.toMatch(/^0:00\.0 /);
    });

let clip = '';

for (const id of VIDEO_TOOLS)
    test(`${id} opens and plays the real video`, async ({ page }) => {
        await openTool(page, id);
        clip ||= await recordWebm(page);
        await choose(page, 'Choose video', {
            name: 'clip.webm',
            mimeType: 'video/webm',
            buffer: Buffer.from(clip, 'base64'),
        });
        await expect(timecode(page)).toHaveText(/^0:00\.00 \/ 0:01\.\d\d$/);
        await main(page).getByRole('button', { name: 'Play' }).click();
        await expect.poll(async () => timecode(page).textContent()).not.toMatch(/^0:00\.00 /);
    });
