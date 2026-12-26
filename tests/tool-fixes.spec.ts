import { expect, test, type Page } from '@playwright/test';
import QRCode from 'qrcode';

import {
    copiedResult,
    inputFields,
    main,
    openTool,
    seedValues,
    stubBrowser,
    tidy,
} from './support';

type Held = Window & { __camera: MediaStream; __take: Blob };

async function choose(page: Page, setting: string, option: string) {
    await page.getByRole('combobox', { name: setting, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
}

async function write(page: Page, text: string) {
    await inputFields(page).first().click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(text);
}

async function withoutDetector(page: Page) {
    await page.addInitScript(() => {
        Reflect.deleteProperty(window, 'BarcodeDetector');
    });
}

test('CSV dates take their order from the column; unclear ones are left and reported', async ({
    page,
}) => {
    await stubBrowser(page);
    await openTool(page, 'csv-cleaner');
    await write(page, 'day\n13/02/2024\n05/01/2024');
    await choose(page, 'Normalize', 'Date');
    await expect
        .poll(async () => tidy(await copiedResult(page)))
        .toBe(tidy('day\n2024-02-13\n2024-01-05'));
    await write(page, 'day\n05/01/2024\n06/02/2024');
    await expect(page.getByText('2 dates unclear: set Date order')).toBeVisible();
    await expect
        .poll(async () => tidy(await copiedResult(page)))
        .toBe(tidy('day\n05/01/2024\n06/02/2024'));
    await page
        .getByRole('radiogroup', { name: 'Date order' })
        .getByRole('radio', { name: 'Day first' })
        .click();
    await expect
        .poll(async () => tidy(await copiedResult(page)))
        .toBe(tidy('day\n2024-01-05\n2024-02-06'));
});

test('Mock CSV has the columns that were chosen', async ({ page }) => {
    await stubBrowser(page);
    await seedValues(page, 'mock-csv-generator', { fields: ['id', 'country'], count: 3 });
    await openTool(page, 'mock-csv-generator');
    await expect.poll(async () => (await copiedResult(page)).split(/\r?\n/)[0]).toBe('id,country');
});

test('Nano IDs use only the characters that were typed', async ({ page }) => {
    await stubBrowser(page);
    await seedValues(page, 'nano-id-generator', {
        alphabet: 'custom',
        characters: 'xyz',
        size: 24,
        count: 5,
    });
    await openTool(page, 'nano-id-generator');
    await expect(page.getByRole('textbox', { name: 'Your characters' })).toHaveValue('xyz');
    await expect.poll(() => copiedResult(page)).toMatch(/^(?:[xyz]{24}\s*){5}$/);
});

test('A ratio needs no third number to be simplified', async ({ page }) => {
    await stubBrowser(page);
    await seedValues(page, 'ratio-calculator', { a: 1920, b: 1080, c: '' });
    await openTool(page, 'ratio-calculator');
    await expect(main(page).getByText('16 : 9', { exact: true }).first()).toBeVisible();
});

test('A QR image is read in a browser without its own QR reader', async ({ page }) => {
    await stubBrowser(page);
    await withoutDetector(page);
    await openTool(page, 'qr-code-scanner');
    const chooser = page.waitForEvent('filechooser');
    await main(page).getByRole('button', { name: 'Choose image' }).click();
    const buffer = await QRCode.toBuffer('https://example.com/menu?table=7', { width: 300 });
    await (await chooser).setFiles({ name: 'menu.png', mimeType: 'image/png', buffer });
    await expect(main(page).getByText('https://example.com/menu?table=7')).toBeVisible();
});

test('The camera reads a QR code, then turns off', async ({ page }) => {
    await stubBrowser(page);
    await withoutDetector(page);
    const code = await QRCode.toDataURL('WIFI:S:Cafe;T:WPA;P:latte;;', { width: 360 });
    await page.addInitScript((source) => {
        navigator.mediaDevices.getUserMedia = async () => {
            const canvas = document.createElement('canvas');
            canvas.width = 640;
            canvas.height = 480;
            const paint = canvas.getContext('2d');
            const image = new Image();
            image.src = source;
            await image.decode();
            setInterval(() => {
                if (!paint) return;
                paint.fillStyle = '#9a9a9a';
                paint.fillRect(0, 0, 640, 480);
                paint.drawImage(image, 140, 60);
            }, 50);
            const stream = canvas.captureStream(20);
            (window as unknown as Held).__camera = stream;
            return stream;
        };
    }, code);
    await openTool(page, 'qr-code-scanner');
    await main(page).getByRole('button', { name: 'Scan with camera' }).click();
    await expect(main(page).getByText('WIFI:S:Cafe;T:WPA;P:latte;;')).toBeVisible();
    await expect
        .poll(() =>
            page.evaluate(() =>
                (window as unknown as Held).__camera.getTracks().map((track) => track.readyState),
            ),
        )
        .toEqual(['ended']);
});

test('A refused camera is explained, and an image can still be chosen', async ({ page }) => {
    await stubBrowser(page);
    await page.addInitScript(() => {
        navigator.mediaDevices.getUserMedia = () =>
            Promise.reject(new DOMException('no', 'NotAllowedError'));
    });
    await openTool(page, 'qr-code-scanner');
    await main(page).getByRole('button', { name: 'Scan with camera' }).click();
    await expect(main(page).getByText('The browser didn’t allow the camera.')).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'Choose image' })).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'Scan with camera' })).toBeVisible();
});

async function shareScreen(page: Page) {
    await stubBrowser(page);
    await seedValues(page, 'screen-recorder', { mic: true, systemAudio: true });
    await page.addInitScript(() => {
        const tone = (hertz: number) => {
            const context = new AudioContext();
            const source = context.createOscillator();
            const level = context.createGain();
            const out = context.createMediaStreamDestination();
            source.frequency.value = hertz;
            level.gain.value = 0.3;
            source.connect(level).connect(out);
            source.start();
            void context.resume();
            return out.stream.getAudioTracks();
        };
        navigator.mediaDevices.getUserMedia = async () => new MediaStream(tone(1000));
        navigator.mediaDevices.getDisplayMedia = async () => {
            const canvas = document.createElement('canvas');
            canvas.width = 320;
            canvas.height = 180;
            const paint = canvas.getContext('2d');
            let frame = 0;
            setInterval(() => {
                frame += 1;
                if (!paint) return;
                paint.fillStyle = `hsl(${frame * 9} 70% 50%)`;
                paint.fillRect(0, 0, 320, 180);
            }, 50);
            return new MediaStream([...canvas.captureStream(20).getTracks(), ...tone(440)]);
        };
        const make = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (blob: Blob) => {
            if (blob.type.startsWith('video/')) (window as unknown as Held).__take = blob;
            return make(blob);
        };
    });
    await openTool(page, 'screen-recorder');
    await main(page).getByRole('button', { name: 'Start recording' }).click();
    await expect(main(page).getByRole('button', { name: 'Stop recording' })).toBeVisible();
    await page.waitForTimeout(2500);
}

test('Leaving the page keeps the recording made so far', async ({ page }) => {
    await shareScreen(page);
    await page.evaluate(() => {
        window.history.pushState({}, '', '/tools/csv-cleaner');
        window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page).toHaveTitle(/CSV cleaner/);
    await page.waitForFunction(() => (window as unknown as Held).__take?.size > 1000);
});

test('A screen recording holds the screen’s sound and the microphone together', async ({
    page,
}) => {
    await shareScreen(page);
    await main(page).getByRole('button', { name: 'Stop recording' }).click();
    await page.waitForFunction(() => (window as unknown as Held).__take);
    const strength = await page.evaluate(async () => {
        const context = new AudioContext();
        const take = await (window as unknown as Held).__take.arrayBuffer();
        const audio = await context.decodeAudioData(take);
        const rate = audio.sampleRate;
        const from = Math.floor(audio.length / 2);
        const data = audio.getChannelData(0).slice(from, from + Math.floor(rate / 2));
        const at = (hertz: number) => {
            let real = 0;
            let other = 0;
            data.forEach((sample, index) => {
                const turn = (2 * Math.PI * hertz * index) / rate;
                real += sample * Math.cos(turn);
                other += sample * Math.sin(turn);
            });
            return (2 * Math.hypot(real, other)) / data.length;
        };
        return { screen: at(440), microphone: at(1000), neither: at(2600) };
    });
    expect(strength.screen).toBeGreaterThan(0.05);
    expect(strength.microphone).toBeGreaterThan(0.05);
    expect(strength.neither).toBeLessThan(0.02);
});

test('Mermaid renderer draws block diagrams', async ({ page }) => {
    await openTool(page, 'mermaid-renderer');
    await inputFields(page)
        .first()
        .fill('block-beta\n  columns 3\n  a["Web"] space b["API"]\n  a-- "talks to" -->b');
    const picture = main(page).getByRole('img', { name: 'Diagram' });
    await expect(picture).toBeVisible({ timeout: 20_000 });
    const drawn = decodeURIComponent((await picture.getAttribute('src')) ?? '');
    for (const word of ['>Web<', '>API<', '>talks<']) expect(drawn).toContain(word);
});

test('Mermaid renderer names C4 and keeps labels readable in every kind', async ({ page }) => {
    await openTool(page, 'mermaid-renderer');
    const picture = main(page).getByRole('img', { name: 'Diagram' });
    const status = page.locator('[data-slot=status-bar]');
    const look = async (selector: string, name: string, source: string) => {
        await inputFields(page).first().fill(source);
        await expect(status).toContainText(`${name} diagram`, { timeout: 20_000 });
        return page.evaluate(
            ([address, wanted]) => {
                const holder = document.createElement('div');
                holder.innerHTML = decodeURIComponent(
                    (address ?? '').split(',').slice(1).join(','),
                );
                document.body.append(holder);
                const text = holder.querySelector(wanted ?? '');
                const style = text && getComputedStyle(text);
                const found = style && [style.paintOrder, style.stroke, style.textAnchor];
                holder.remove();
                return found;
            },
            [await picture.getAttribute('src'), selector],
        );
    };
    const white = 'rgb(255, 255, 255)';
    expect(
        await look(
            'line[marker-end] + text',
            'C4',
            'C4Context\n  Person(a, "User")\n  System(b, "Bank")\n  Rel(a, b, "Uses")',
        ),
    ).toEqual(['stroke', white, 'middle']);
    expect(
        await look(
            '.edgeLabel text',
            'Swimlane',
            'swimlane-beta LR\n  subgraph One\n    a[A]\n  end\n  subgraph Two\n    b[B]\n  end\n  a -->|Needs change| b',
        ),
    ).toEqual(['stroke', white, 'start']);
    expect(
        (
            await look(
                '.usecase-ellipse .label text',
                'Use case',
                'usecase-beta\nactor Customer\nCheckout("Place order")\nCustomer --> Checkout',
            )
        )?.[2],
    ).toBe('middle');
});

async function drawn(page: Page, name: string, source: string) {
    await inputFields(page).first().fill(source);
    await expect(page.locator('[data-slot=status-bar]')).toContainText(`${name} diagram`, {
        timeout: 20_000,
    });
    const address = await main(page).getByRole('img', { name: 'Diagram' }).getAttribute('src');
    await page.evaluate((src) => {
        document.querySelector('#drawn')?.remove();
        const holder = document.createElement('div');
        holder.id = 'drawn';
        holder.innerHTML = decodeURIComponent((src ?? '').split(',').slice(1).join(','));
        document.body.append(holder);
    }, address);
}

test('Mermaid renderer takes the keywords of newer versions and names each kind', async ({
    page,
}) => {
    await openTool(page, 'mermaid-renderer');
    for (const [name, source] of [
        ['Wardley', 'wardley\ntitle Tea\nanchor Customer [0.95, 0.63]'],
        ['Tree view', 'treeView\n    app/\n        index.js'],
        ['Use case', '%% shop\nusecase\nactor Customer\nPay("Pay")\nCustomer --> Pay'],
        ['Railroad EBNF', 'railroad-ebnf\nsign = "+" | "-" ;'],
        ['Git graph', 'gitGraph\n  commit'],
        ['Quadrant', 'quadrantChart\n  x-axis Low --> High\n  A: [0.3, 0.6]'],
    ] as const)
        await drawn(page, name, source);
});

test('Mermaid renderer centers state names', async ({ page }) => {
    await openTool(page, 'mermaid-renderer');
    await drawn(
        page,
        'State',
        'stateDiagram-v2\n  Idle --> Far\n  Far : A state with a longer name',
    );
    const off = await page.locator('#drawn .statediagram-state').evaluateAll((states) =>
        states.map((state) => {
            const middle = (part: string) => {
                const place = state.querySelector(part)?.getBoundingClientRect();
                return place ? place.x + place.width / 2 : Number.NaN;
            };
            return Math.abs(middle('rect.label-container') - middle('text'));
        }),
    );
    expect(off).toHaveLength(2);
    for (const distance of off) expect(distance).toBeLessThan(2);
});

test('C4 labels stay between their boxes and are light in the Dark theme', async ({ page }) => {
    await openTool(page, 'mermaid-renderer');
    await page.getByRole('radio', { name: 'Dark', exact: true }).click();
    await drawn(
        page,
        'C4',
        'C4Context\n  System(a, "Bank")\n  System(b, "Mail")\n  Rel(a, b, "Sends every single mail", "SMTP over TLS 1.3")',
    );
    const labels = await page.locator('#drawn').evaluate((holder) => {
        const arrow = holder.querySelector('line[marker-end]')?.getBoundingClientRect();
        return [...holder.querySelectorAll('.c4-relation')].map((label) => {
            const place = label.getBoundingClientRect();
            return {
                inside: arrow && place.left >= arrow.left && place.right <= arrow.right,
                color: getComputedStyle(label).fill,
            };
        });
    });
    const clear = { inside: true, color: 'rgb(204, 204, 204)' };
    expect(labels).toEqual([clear, clear]);
});
