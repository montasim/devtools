import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const sidebarGroup = (page: Page) =>
    page
        .locator('nav')
        .getByRole('region', { name: / tools$/ })
        .first();

test('every tool has exactly one home group', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const found = await page.evaluate(async () => {
        const path = '/src/lib/catalog.ts';
        const { GROUPS, AI_COLLECTION, findTool } = (await import(path)) as {
            GROUPS: { id: string; sections: { tools: { id: string }[] }[] }[];
            AI_COLLECTION: { sections: { tools: { id: string }[] }[] };
            findTool: (id: string) => { group: { id: string } } | undefined;
        };
        const ids = GROUPS.flatMap((group) =>
            group.sections.flatMap((section) => section.tools.map((tool) => tool.id)),
        );
        const ai = AI_COLLECTION.sections.flatMap((section) =>
            section.tools.map((tool) => tool.id),
        );
        return {
            groups: GROUPS.map((group) => group.id),
            tools: ids.length,
            twice: ids.filter((id, at) => ids.indexOf(id) !== at),
            ai: ai.length,
            homeless: ai.filter((id) => !findTool(id)),
        };
    });
    expect(found.groups).not.toContain('ai');
    expect(found.groups).toHaveLength(12);
    expect(found.tools).toBe(634);
    expect(found.twice).toEqual([]);
    expect(found.ai).toBe(15);
    expect(found.homeless).toEqual([]);
});

test('a tool opens in its home group from anywhere', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/browse/developer');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Featured', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Popular', exact: true })).toBeVisible();
    await expect(
        page.getByRole('heading', { name: 'Other categories', exact: true }),
    ).toBeVisible();
    await expect(
        page
            .locator('section')
            .filter({ has: page.getByRole('heading', { name: 'Other categories', exact: true }) })
            .getByRole('button'),
    ).toHaveCount(11);
    await expect(page.getByRole('heading', { name: 'All tools', exact: true })).toBeVisible();
    await page.getByRole('textbox', { name: 'Filter developer tools' }).fill('camel');
    await page
        .getByRole('button', { name: /^camelCase/ })
        .first()
        .click();
    await expect(page).toHaveURL(/\/tools\/camel-case$/);
    await expect(sidebarGroup(page)).toHaveAccessibleName('Text tools');
});

const GROUP_TOTALS: Record<string, number> = {
    images: 105,
    pdf: 81,
    data: 49,
    developer: 163,
    text: 77,
    design: 45,
    files: 17,
    utilities: 92,
    business: 40,
    social: 33,
    security: 38,
    media: 42,
};

for (const [id, total] of Object.entries(GROUP_TOTALS)) {
    test(`${id} lists and counts its own and shared tools`, async ({ page }) => {
        await stubBrowser(page);
        await page.goto(`/browse/${id}`);
        await page.waitForLoadState('networkidle');
        const main = page.locator('section');
        const lists = main.filter({
            hasNot: page.getByRole('heading', { name: /^(Featured|Popular|Other categories)$/ }),
        });
        const titles = await lists.locator('button b').allTextContents();
        expect(titles).toHaveLength(total);
        expect(new Set(titles).size).toBe(total);
        await expect(
            page.getByRole('button', { name: new RegExp(`^All · ${total}$`) }),
        ).toHaveCount(1);
        await expect(sidebarGroup(page)).toBeVisible();
        const sections = await sidebarGroup(page)
            .getByText(/ · \d+$/)
            .allTextContents();
        expect(sections.reduce((sum, text) => sum + Number(text.split(' · ').pop()), 0)).toBe(
            total,
        );
    });
}

test('On-device AI is a collection, and its tools open in their own groups', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/browse/ai');
    await page.waitForLoadState('networkidle');
    await expect(
        page.getByText(/Tools that run a model on your device.* · 15 tools/),
    ).toBeVisible();
    await page
        .getByRole('button', { name: /^Remove background/ })
        .first()
        .click();
    await expect(page).toHaveURL(/\/tools\/remove-background$/);
    await expect(sidebarGroup(page)).toHaveAccessibleName('Images tools');

    await page.goto('/');
    await expect(
        page.locator('nav').getByRole('button', { name: /^Remove background/ }),
    ).toBeVisible();
    await page
        .getByRole('button', { name: /^On-device AI/ })
        .first()
        .click();
    await expect(
        page
            .locator('nav')
            .getByRole('button', { name: /^Translator/ })
            .first(),
    ).toBeVisible();
});

test('special collections use browse pages and group links navigate into their sections', async ({
    page,
}) => {
    await stubBrowser(page);
    await page.addInitScript(() => {
        localStorage.setItem(
            'devtools.lists',
            JSON.stringify({
                state: { lists: { 'favourite-tools': ['amount-in-words'] } },
                version: 0,
            }),
        );
        localStorage.setItem(
            'devtools.shell',
            JSON.stringify({
                state: {
                    collapsed: false,
                    favouritesOpen: false,
                    recentOpen: true,
                    aiOpen: false,
                    hiddenPanels: [],
                    recentTools: ['axios-code-generator'],
                },
                version: 0,
            }),
        );
    });
    await page.goto('/recent');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Recent', exact: true })).toBeVisible();
    await expect(page.getByText('SHOW', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Featured', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Popular', exact: true })).toHaveCount(0);
    await page.goto('/favorites');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Favorites', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Featured', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Popular', exact: true })).toHaveCount(0);
    const favourites = page.getByRole('button', { name: /^Favorites/ });
    await favourites.click();
    await expect(
        page.locator('nav').getByRole('button', { name: /^Amount in words/ }),
    ).toBeVisible();
    await favourites.click();
    await expect(page.locator('nav').getByRole('button', { name: /^Amount in words/ })).toHaveCount(
        0,
    );
    await page.getByRole('button', { name: /^Recent/ }).click();
    await expect(page).toHaveURL(/\/recent$/);
    await expect(
        page.locator('nav').getByRole('button', { name: /^Axios code generator/ }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: /^Recent/ }).click();
    await expect(
        page.locator('nav').getByRole('button', { name: /^Axios code generator/ }),
    ).toBeVisible();
    await page.goto('/on-device-ai');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Featured', exact: true })).toBeVisible();
    await page.goto('/recent');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /^Media 42$/ }).click();
    await expect(page).toHaveURL(/\/browse\/media$/);
    await expect(sidebarGroup(page)).toHaveAccessibleName('Media tools');
    await page.goto('/recent');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /^Favorites/ }).click();
    await expect(page).toHaveURL(/\/favorites$/);
});

test('the sidebar shows Favorites only while a tool is starred', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/tools/amount-in-words');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'All tools', exact: true }).click();
    const nav = page.locator('nav').first();
    const favourites = nav.getByRole('button', { name: /^Favorites/ });
    await expect(nav.getByRole('button', { name: /^On-device AI/ })).toBeVisible();
    await expect(favourites).toHaveCount(0);
    await page.getByRole('button', { name: 'Add to Favorites' }).click();
    await expect(favourites).toHaveText(/1/);
    await page.getByRole('button', { name: 'Remove from Favorites' }).click();
    await expect(favourites).toHaveCount(0);
});
