import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const sidebarGroup = (page: Page) =>
    page
        .locator('nav')
        .getByRole('region', { name: / tools$/ })
        .first();

test('every tool lives in exactly one group', async ({ page }) => {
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
    expect(found.tools).toBe(577);
    expect(found.twice).toEqual([]);
    expect(found.ai).toBe(17);
    expect(found.homeless).toEqual([]);
});

test('a tool opens in its home group from anywhere', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/browse/developer');
    await page.waitForLoadState('networkidle');
    await expect(
        page.getByRole('heading', { name: 'Also useful, from other groups' }),
    ).toBeVisible();
    await page.getByRole('textbox', { name: 'Filter developer tools' }).fill('camel');
    await page
        .getByRole('button', { name: /^camelCase/ })
        .first()
        .click();
    await expect(page).toHaveURL(/\/tools\/camel-case$/);
    await expect(sidebarGroup(page)).toHaveAccessibleName('Text tools');
});

test('On-device AI is a collection, and its tools open in their own groups', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/browse/ai');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/17 tools that run a model on your device/)).toBeVisible();
    await page
        .getByRole('button', { name: /^Remove background/ })
        .first()
        .click();
    await expect(page).toHaveURL(/\/tools\/remove-background$/);
    await expect(sidebarGroup(page)).toHaveAccessibleName('Images tools');

    await page.goto('/');
    await page.waitForLoadState('networkidle');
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
