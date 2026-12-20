import { z } from 'zod';

import { defineTool, idleContext, ToolError, type ToolEffects } from '@/tools/define';

type LineSpec<Schema extends z.ZodObject> = {
    id: string;
    description: string;
    options?: Schema;
    lines: (lines: string[], options: z.infer<Schema>) => string[];
    summary: (result: string[], options: z.infer<Schema>, input: string[]) => string;
    none?: [title: string, detail: string];
    effects?: ToolEffects;
    api?: [group: string, slug: string];
    workerFrom?: number;
    examples: { input: string; options?: Partial<z.infer<Schema>>; result: string }[];
};

const NO_OPTIONS = z.object({});

export function lineTool<Schema extends z.ZodObject = typeof NO_OPTIONS>(spec: LineSpec<Schema>) {
    const options = (spec.options ?? NO_OPTIONS) as Schema;
    const tool = defineTool({
        id: spec.id,
        description: spec.description,
        input: 'text',
        output: 'text',
        options,
        run: (text: string, chosen) => {
            if (!text.trim())
                throw new ToolError(
                    'Nothing to work on',
                    'The input is empty. Paste or type text.',
                );
            const result = spec.lines(text.split(/\r?\n/), chosen);
            if (spec.none && !result.some((line) => line.trim())) throw new ToolError(...spec.none);
            return result.join('\n');
        },
        summary: (result, chosen, input) =>
            [spec.summary(result.split('\n'), chosen, input.split(/\r?\n/))].filter(Boolean),
        downloads: ['Text'],
        emailText: (result) => result,
        effects: spec.effects ?? 'none',
        runsIn: 'page',
        workerFrom: spec.workerFrom,
        api: { group: spec.api?.[0] ?? 'text', slug: spec.api?.[1] ?? spec.id },
        examples: spec.examples.map((example) => ({
            input: example.input,
            options: example.options ?? {},
            result: example.result,
        })),
    });
    for (const example of tool.examples) {
        const got = tool.run(example.input, options.parse(example.options), idleContext());
        console.assert(got === example.result, `${spec.id}: ${example.input} → ${String(got)}`);
    }
    return tool;
}
