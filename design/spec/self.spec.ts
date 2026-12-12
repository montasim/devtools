import { expect, test } from '@playwright/test';

import { settle, SIZES, type Size, specUrl, THEMES } from './shots';

/** The spec itself: every page, state, size and theme opens at full size without an error. */
test('every spec frame renders', async ({ page }) => {
    test.setTimeout(600_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(specUrl('home', 'd', 'ready', 'light'));
    await settle(page, true);
    const pages = await page.evaluate(() => {
        const { PAGES } = (
            window as unknown as { SPEC: { PAGES: Record<string, { states: string[] }> } }
        ).SPEC;
        return Object.entries(PAGES).map(([k, p]) => [k, p.states] as const);
    });
    let frames = 0;
    for (const [p, states] of pages)
        for (const st of states)
            for (const size of Object.keys(SIZES) as Size[])
                for (const theme of THEMES) {
                    await page.setViewportSize(SIZES[size]);
                    await page.goto(specUrl(p, size, st, theme));
                    await settle(page, true);
                    const box = await page.locator('[data-shot]').boundingBox();
                    expect
                        .soft(box, `${p}/${st}/${size}/${theme}`)
                        .toEqual({ x: 0, y: 0, ...SIZES[size] });
                    frames++;
                }
    expect(errors).toEqual([]);
    expect(frames).toBeGreaterThan(400);
});
