import { expect, type Page, test } from '@playwright/test';

import { settle, SIZES, specUrl, THEMES } from './shots';

/** Text in the desktop sidebar, top to bottom, as the spec's Home frame draws it. */
const LABELS = [
    'DevTools',
    'Search everything',
    'AI workspace',
    'Library',
    'Share',
    'URL shortener',
    'MCP',
    'Games',
    'Tools',
    'Favourites',
    'AI tools',
    'Images',
    'PDF',
    'Data',
    'Developer',
    'Text',
    'Design',
    'Files',
    'Utilities',
    'Business',
    'Social',
    'Security',
    'Media',
    'Support',
];

/** Where each label's text sits in the sidebar, the sidebar's box, and its colours. */
async function measure(page: Page, sidebar: string) {
    return page.evaluate(
        ({ sidebar, labels }) => {
            const side = document.querySelector<HTMLElement>(sidebar)!;
            const box = side.getBoundingClientRect();
            const texts: Record<string, number[]> = {};
            const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
                const t = n.textContent!.trim();
                if (!labels.includes(t) || texts[t]) continue;
                const el = n.parentElement!;
                if (el.closest('.sr-only') || getComputedStyle(el).visibility === 'hidden')
                    continue;
                const range = document.createRange();
                range.selectNodeContents(n);
                const r = range.getBoundingClientRect();
                if (!r.width) continue;
                const cs = getComputedStyle(el);
                texts[t] = [
                    Math.round(r.left - box.left),
                    Math.round(r.top - box.top),
                    Math.round(r.width),
                    parseFloat(cs.fontSize),
                    Number(cs.fontWeight),
                ];
            }
            const cs = getComputedStyle(side);
            return {
                width: Math.round(box.width),
                background: cs.backgroundColor,
                border: cs.borderRightColor,
                texts,
            };
        },
        { sidebar, labels: LABELS },
    );
}

/** The desktop sidebar on Home against the spec's Home frame, light and dark. */
for (const theme of THEMES)
    test(`sidebar/${theme}`, async ({ page }) => {
        await page.setViewportSize(SIZES.d);
        await page.addInitScript((t) => {
            localStorage.setItem('devtools:theme', JSON.stringify(t));
            localStorage.setItem(
                'utility-preferences',
                JSON.stringify({ state: { values: { 'guide.seen.app': true } }, version: 0 }),
            );
        }, theme);
        await page.goto(specUrl('home', 'd', 'ready', theme));
        await settle(page, true);
        const spec = await measure(page, '[data-shot] .side');
        await page.goto('/');
        await settle(page, false);
        const app = await measure(page, 'aside[aria-label="Tools sidebar"]');

        expect.soft(app.width, 'width').toBe(spec.width);
        expect.soft(app.background, 'background').toBe(spec.background);
        expect.soft(app.border, 'border').toBe(spec.border);
        for (const label of LABELS) {
            const [sx, sy, sw, sf, sb] = spec.texts[label] ?? [];
            const [ax, ay, aw, af, ab] = app.texts[label] ?? [];
            expect.soft(ax !== undefined, `${label} shown`).toBe(sx !== undefined);
            if (sx === undefined || ax === undefined) continue;
            // Icons differ in glyph (Hugeicons for the spec's Tabler), so 1px of slack in place
            expect.soft(Math.abs(ax - sx), `${label} x ${ax} vs ${sx}`).toBeLessThanOrEqual(1);
            expect.soft(Math.abs(ay - sy), `${label} y ${ay} vs ${sy}`).toBeLessThanOrEqual(1);
            expect.soft(Math.abs(aw - sw), `${label} width ${aw} vs ${sw}`).toBeLessThanOrEqual(2);
            expect.soft(af, `${label} size`).toBe(sf);
            expect.soft(ab, `${label} weight`).toBe(sb);
        }
    });

/** Boxes of the app bar's parts, relative to the bar, and where its texts sit. */
async function bar(page: Page, sel: Record<'bar' | 'menu' | 'logo' | 'search', string>) {
    return page.evaluate(
        ({ sel, texts }) => {
            const bar = document.querySelector<HTMLElement>(sel.bar)!;
            const b = bar.getBoundingClientRect();
            const rect = (el: Element | null) => {
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return [r.left - b.left, r.top - b.top, r.width, r.height].map(Math.round);
            };
            const out: Record<string, number[] | string | null> = {
                bar: rect(bar),
                background: getComputedStyle(bar).backgroundColor,
                border: getComputedStyle(bar).borderBottomColor,
            };
            for (const k of ['menu', 'logo', 'search'] as const)
                out[k] = rect(bar.querySelector(sel[k]));
            const walker = document.createTreeWalker(bar, NodeFilter.SHOW_TEXT);
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
                const t = n.textContent!.trim();
                if (!texts.includes(t) || out[t]) continue;
                const range = document.createRange();
                range.selectNodeContents(n);
                const r = range.getBoundingClientRect();
                if (r.width) out[t] = [Math.round(r.left - b.left), Math.round(r.top - b.top)];
            }
            return out;
        },
        { sel, texts: ['Home', 'Search'] },
    );
}

/** The tablet and phone app bar on Home against the spec's frames. */
for (const size of ['t', 'p'] as const)
    for (const theme of THEMES)
        test(`app-bar/${size}/${theme}`, async ({ page }) => {
            await page.setViewportSize(SIZES[size]);
            await page.addInitScript((t) => {
                localStorage.setItem('devtools:theme', JSON.stringify(t));
                localStorage.setItem(
                    'utility-preferences',
                    JSON.stringify({ state: { values: { 'guide.seen.app': true } }, version: 0 }),
                );
            }, theme);
            await page.goto(specUrl('home', size, 'ready', theme));
            await settle(page, true);
            const spec = await bar(page, {
                bar: '[data-shot] .ab',
                menu: 'button.mb',
                logo: '.logo',
                search: '.srch',
            });
            await page.goto('/');
            await settle(page, false);
            const app = await bar(page, {
                bar: 'header',
                menu: 'button[aria-label="Open the tools menu"]',
                logo: '.logo-mark',
                search: '[data-action="open-search"]',
            });
            for (const key of Object.keys(spec)) {
                const s = spec[key];
                const a = app[key];
                if (Array.isArray(s) && Array.isArray(a))
                    s.forEach((v, i) =>
                        expect
                            .soft(Math.abs(a[i] - v), `${key}[${i}] ${a[i]} vs ${v}`)
                            .toBeLessThanOrEqual(1),
                    );
                else expect.soft(a, key).toEqual(s);
            }
        });
