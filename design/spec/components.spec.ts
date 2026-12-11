import { expect, test } from '@playwright/test';

import { settle, specUrl, THEMES } from './shots';

/** The computed styles that make a component look like its spec class. */
const PROPS = [
    'height',
    'paddingLeft',
    'paddingRight',
    'paddingTop',
    'borderTopWidth',
    'borderTopColor',
    'borderTopLeftRadius',
    'backgroundColor',
    'backgroundImage',
    'color',
    'fontSize',
    'fontWeight',
    'letterSpacing',
    'textTransform',
] as const;

type Styles = Record<string, Record<string, string>>;

/**
 * Every element on /dev/components marked data-spec="<spec classes>" against the same classes drawn
 * by the spec's own CSS inside a spec frame, in light and dark.
 */
for (const theme of THEMES)
    test(`components/${theme}`, async ({ page }) => {
        await page.addInitScript(
            (t) => localStorage.setItem('devtools:theme', JSON.stringify(t)),
            theme,
        );
        await page.goto('/dev/components');
        await settle(page, false);
        const app = await page.evaluate((props) => {
            const out: Record<string, Record<string, string>> = {};
            for (const el of document.querySelectorAll<HTMLElement>('[data-spec]')) {
                const target = el.hasAttribute('data-spec-first')
                    ? (el.firstElementChild as HTMLElement)
                    : el;
                const cs = getComputedStyle(target);
                const skip = (el.dataset.specSkip ?? '').split(' ');
                out[el.dataset.spec!] = Object.fromEntries(
                    props.filter((p) => !skip.includes(p)).map((p) => [p, cs[p]]),
                );
            }
            return out;
        }, PROPS);
        expect(Object.keys(app).length).toBeGreaterThan(20);

        await page.goto(specUrl('home', 'd', 'ready', theme));
        await settle(page, true);
        const spec: Styles = await page.evaluate(
            ({ classes, props }) => {
                const frame = document.querySelector<HTMLElement>('[data-shot]')!;
                const probe = document.createElement('div');
                probe.style.cssText = 'position:absolute;left:0;top:0;display:block';
                frame.appendChild(probe);
                const out: Record<string, Record<string, string>> = {};
                for (const cls of classes) {
                    const el = document.createElement(cls.startsWith('code') ? 'pre' : 'span');
                    el.className = cls;
                    el.textContent = 'Run';
                    probe.appendChild(el);
                    const cs = getComputedStyle(el);
                    out[cls] = Object.fromEntries(props.map((p) => [p, cs[p]]));
                }
                return out;
            },
            { classes: Object.keys(app), props: PROPS },
        );

        // Fully round is any radius from 999px; a border colour only counts where there is a
        // border; an inline sample has no fixed height to compare.
        const same = (prop: string, a: string, b: string, s: Record<string, string>) =>
            (prop === 'borderTopLeftRadius' && parseFloat(a) >= 999 && parseFloat(b) >= 999) ||
            (prop === 'borderTopColor' && s.borderTopWidth === '0px') ||
            (prop === 'height' && b === 'auto') ||
            a === b;
        for (const [cls, styles] of Object.entries(app))
            for (const [prop, value] of Object.entries(styles))
                if (!same(prop, value, spec[cls][prop], spec[cls]))
                    expect.soft(value, `${cls} · ${prop} (${theme})`).toBe(spec[cls][prop]);
    });
