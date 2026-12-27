import { z } from 'zod';

import { ToolError, type RunContext } from '@/tools/define';
import { TOOLS, type AnyTool } from '@/tools/index';
import { runInWorker } from '@/tools/worker-pool';

export type AiTool = {
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
    takes: string;
    gives: string;
    examples: { input: unknown; options: unknown }[];
};

export type AiCall =
    | { kind: 'done'; output: unknown; summary: string[]; keep: boolean }
    | { kind: 'ask'; question: string }
    | { kind: 'error'; title: string; detail: string };

const argsFor = (tool: AnyTool) =>
    z.object({
        input: tool.input === 'text' ? z.string().describe('The text to work on') : z.unknown(),
        options: tool.options.optional(),
    });

export function aiTools(): AiTool[] {
    return Object.values(TOOLS)
        .filter((tool) => tool.input !== 'files' && tool.effects !== 'network')
        .map((tool) => ({
            name: tool.id,
            description: tool.description,
            input_schema: z.toJSONSchema(argsFor(tool), { io: 'input' }),
            takes: tool.input,
            gives: tool.output,
            examples: tool.examples.map(({ input, options }) => ({ input, options })),
        }));
}

export async function callTool(
    name: string,
    args: unknown,
    context: RunContext,
    confirmed = false,
): Promise<AiCall> {
    const tool = TOOLS[name];
    if (!tool || tool.input === 'files')
        return { kind: 'error', title: 'Unknown tool', detail: name };
    const parsed = argsFor(tool).safeParse(args);
    if (!parsed.success)
        return {
            kind: 'error',
            title: 'Wrong arguments',
            detail: parsed.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join('; '),
        };
    if (tool.effects === 'network' && !confirmed)
        return {
            kind: 'ask',
            question: `${tool.description} This sends a request over the network. Go ahead?`,
        };
    const options = tool.options.parse(parsed.data.options ?? {});
    try {
        const output =
            tool.runsIn === 'worker' && typeof Worker !== 'undefined'
                ? await runInWorker(tool.id, parsed.data.input, options, context)
                : await tool.run(parsed.data.input, options, { ...context, tool: tool.id });
        return {
            kind: 'done',
            output,
            summary: tool.summary(output, options, parsed.data.input),
            keep: tool.effects !== 'secret',
        };
    } catch (error) {
        return error instanceof ToolError
            ? { kind: 'error', title: error.message, detail: error.detail }
            : { kind: 'error', title: 'The tool couldn’t run', detail: String(error) };
    }
}
