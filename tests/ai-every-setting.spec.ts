import { expect, test } from '@playwright/test';

import { stubBrowser } from './support';

type Value = string | number | boolean;
type Field = { key: string; l: string; k: string; c?: string[]; min?: number; max?: unknown };
type Spec = { type?: string; minimum?: number; maximum?: number };

test('every value of every setting is read by its name in the AI workspace', async ({ page }) => {
    test.setTimeout(180_000);
    await stubBrowser(page);
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    const found = await page.evaluate(async () => {
        const load = (path: string) => import(path) as Promise<never>;
        const { GROUPS } = (await load('/src/lib/catalog.ts')) as {
            GROUPS: { sections: { tools: { id: string }[] }[] }[];
        };
        const { chatMessage, decidedTool } = (await load(
            '/src/components/app-pages/chat-thread.tsx',
        )) as {
            chatMessage: (text: string, files: never[], chosen: string) => unknown;
            decidedTool: (message: unknown) => { values: Record<string, Value> };
        };
        const { specsOf, enumValues, choiceLabel } = (await load(
            '/src/lib/settings-from-words.ts',
        )) as {
            specsOf: (options: unknown) => Record<string, Spec>;
            enumValues: (spec: Spec) => string[];
            choiceLabel: (field: Field, values: string[], value: string) => string;
        };
        const { settingsFor, isSecretField } = (await load('/src/lib/tool-settings.ts')) as {
            settingsFor: (id: string, group: string) => { f: Field[] } | undefined;
            isSecretField: (field: Field) => boolean;
        };
        const { toolDefinition } = (await load('/src/tools/index.ts')) as {
            toolDefinition: (id: string) => { input: string; options: unknown } | undefined;
        };
        const spoken: Record<string, string> = { '\t': 'tab', ' ': 'space' };

        const saysFor = (field: Field, spec: Spec): [Value, string][] => {
            const label = field.l.replace(/\s*\([^)]*\)\s*$/, '');
            const values = enumValues(spec).length ? enumValues(spec) : (field.c ?? []);
            if (spec.type === 'boolean' || (field.k === 'switch' && !enumValues(spec).length))
                return [
                    [true, `${label} on`],
                    [false, `${label} off`],
                ];
            if (field.k === 'choice')
                return values.map((value) => [
                    value,
                    `${label} ${spoken[value] ?? choiceLabel(field, values, value)}`,
                ]);
            if (field.k === 'number') {
                const low = spec.minimum ?? field.min ?? 1;
                const high =
                    spec.maximum ?? (typeof field.max === 'number' ? field.max : low + 100);
                return [low, high]
                    .filter((value) => Math.abs(value) < 1e9)
                    .map((value) => [value, `${label} ${String(value)}`]);
            }
            if (field.k === 'color') return [['#12ab34', `${label} #12ab34`]];
            return field.k === 'text' && !isSecretField(field)
                ? [['sample words', `${label} "sample words"`]]
                : [];
        };

        const ids = [
            ...new Set(
                GROUPS.flatMap((group) =>
                    group.sections.flatMap((section) => section.tools.map((tool) => tool.id)),
                ),
            ),
        ];
        const wrong: string[] = [];
        let asked = 0;
        for (const id of ids) {
            const tool = toolDefinition(id);
            const specs = tool ? specsOf(tool.options) : {};
            const typed = tool?.input === 'text' || tool?.input === 'json';
            const ask = (parts: [string, Value, string][]) => {
                asked += 1;
                const said = `with ${parts.map((part) => part[2]).join(' and ')}`;
                const text = typed ? `${said}:\nb a\na c` : said;
                const { values } = decidedTool(chatMessage(text, [], id));
                for (const [key, value] of parts)
                    if (String(values[key]) !== String(value))
                        wrong.push(`${id}: ${said} → ${key} is ${String(values[key])}`);
            };
            const settings = (settingsFor(id, '')?.f ?? [])
                .filter(
                    (field) =>
                        !(typed && ['text', 'input'].includes(field.key)) &&
                        field.key !== 'flags' &&
                        !field.l.includes(','),
                )
                .map((field) =>
                    saysFor(field, specs[field.key] ?? {}).map(
                        ([value, say]): [string, Value, string] => [field.key, value, say],
                    ),
                )
                .filter((says) => says.length);
            settings.forEach((says, at) => {
                says.forEach((say) => ask([say]));
                for (const other of settings.slice(at + 1)) {
                    const [first, last] = [says[0], other.at(-1)];
                    if (!first || !last) continue;
                    ask([first, last]);
                    ask([last, first]);
                }
            });
        }
        return { tools: ids.length, asked, wrong: wrong.slice(0, 40) };
    });
    expect(found.tools).toBe(613);
    expect(found.asked).toBeGreaterThan(15_000);
    expect(found.wrong).toEqual([]);
});
