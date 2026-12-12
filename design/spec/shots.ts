import path from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Page } from '@playwright/test';

/** The spec's frame sizes: desktop, tablet, phone. */
export const SIZES = {
    d: { width: 1440, height: 900 },
    t: { width: 820, height: 1060 },
    p: { width: 390, height: 844 },
} as const;
export type Size = keyof typeof SIZES;
export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

const SPEC = pathToFileURL(path.resolve('design/spec/index.html')).href;

/** One spec frame at its real size, alone on the page. */
export const specUrl = (page: string, size: Size, state: string, theme: Theme) =>
    `${SPEC}?shot=${[page, size, state, theme].join(',')}`;

/** Fonts loaded and the frame drawn, so a screenshot is final. */
export async function settle(page: Page, spec: boolean) {
    if (spec) await page.waitForSelector('html[data-ready]');
    else await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
}

/** Same comparison everywhere: antialiasing ignored, 0.1 colour threshold, at most 0.5% of pixels differ. */
export const SAME = {
    threshold: 0.1,
    maxDiffPixelRatio: 0.005,
    animations: 'disabled',
    caret: 'hide',
} as const;
