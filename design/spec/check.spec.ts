import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { SAME, settle, SIZES, type Size, specUrl, THEMES } from './shots';

/**
 * Each rebuilt page against its spec frames. routes.json maps a spec page to the app's address,
 * and each spec state to what the address needs for it (a query with ?sample=… fixtures). Pages
 * are added to routes.json as their phase rebuilds them. Run one page: pnpm check:spec --grep games/
 */
const ROUTES: Record<string, { path: string; states: Record<string, string> }> = JSON.parse(
    readFileSync('design/spec/routes.json', 'utf8'),
);

for (const [page, { path: address, states }] of Object.entries(ROUTES))
    for (const [state, query] of Object.entries(states))
        for (const size of Object.keys(SIZES) as Size[])
            for (const theme of THEMES)
                test(`${page}/${state}/${size}/${theme}`, async ({ browser }, info) => {
                    const name = `${page}-${state}-${size}-${theme}.png`;
                    const ctx = await browser.newContext({
                        viewport: SIZES[size],
                        colorScheme: theme,
                    });
                    const tab = await ctx.newPage();

                    await tab.goto(specUrl(page, size, state, theme));
                    await settle(tab, true);
                    const expected = info.snapshotPath(name);
                    mkdirSync(path.dirname(expected), { recursive: true });
                    writeFileSync(expected, await tab.screenshot(SAME));

                    await tab.addInitScript(
                        (t) => localStorage.setItem('devtools:theme', JSON.stringify(t)),
                        theme,
                    );
                    await tab.goto(address + query);
                    await settle(tab, false);
                    await expect(tab).toHaveScreenshot(name, SAME);
                    await ctx.close();
                });
