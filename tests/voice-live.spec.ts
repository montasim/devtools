import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const mics = (page: Page) => ({
    home: page.locator('main').getByRole('button', { name: 'Search by voice' }),
    search: page.getByRole('dialog').getByRole('button', { name: 'Search by voice' }),
    chat: page.getByRole('button', { name: 'Speak instead' }),
});

async function openSearch(page: Page) {
    await expect(async () => {
        await page.keyboard.press('Control+Shift+P');
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
    }).toPass();
}

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test.use({
    permissions: ['microphone'],
    launchOptions: {
        args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
});

for (const place of ['home', 'search', 'chat'] as const)
    test(`the ${place} microphone shows the waveform, the time and the words`, async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem(
                'devtools.models-allowed',
                JSON.stringify(['onnx-community/moonshine-base-ONNX']),
            );
            const Real = window.Worker;
            class FakeVoice extends EventTarget {
                onmessage: ((event: MessageEvent) => void) | null = null;
                onerror: ((event: Event) => void) | null = null;
                postMessage(ask: { seq: number; audio: Float32Array | null }) {
                    setTimeout(() =>
                        this.onmessage?.(
                            new MessageEvent('message', {
                                data: {
                                    type: 'text',
                                    seq: ask.seq,
                                    text: ask.audio ? 'make my photo smaller' : '',
                                },
                            }),
                        ),
                    );
                }
                terminate() {}
            }
            window.Worker = function Worker(url: string | URL, options?: WorkerOptions) {
                return String(url).includes('voice')
                    ? (new FakeVoice() as unknown as Worker)
                    : new Real(url, options);
            } as unknown as typeof Worker;
        });
        await page.goto(place === 'chat' ? '/ai' : '/');
        await page.waitForLoadState('networkidle');
        if (place === 'search') await openSearch(page);
        const stop = page.getByRole('button', { name: 'Stop and use what you said' });
        await expect(async () => {
            await mics(page)[place].click();
            await expect(stop).toBeVisible({ timeout: 2000 });
        }).toPass();
        await expect(page.locator('[data-slot=voice-meter]')).toBeVisible();
        await expect(page.getByText(/Listening… 0:0\d · press stop/)).toBeVisible();
        const box =
            place === 'chat'
                ? page.getByRole('textbox', { name: 'Message' })
                : place === 'search'
                  ? page.getByRole('dialog').getByRole('combobox')
                  : page.locator('main').getByRole('combobox').first();
        await expect(box, 'the words show while speaking').toHaveValue('make my photo smaller', {
            timeout: 10_000,
        });
        await stop.click();
        await expect(page.locator('[data-slot=voice-meter]')).toBeHidden();
        await expect(box).toHaveValue('make my photo smaller');
    });
