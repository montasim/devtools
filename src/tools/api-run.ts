import { z } from 'zod';

import { choiceCase, idleContext, ToolError } from '@/tools/define';
import type { AnyTool } from '@/tools/index';

export type ApiAnswer =
    | { status: 200; body: { output: unknown } }
    | { status: 400 | 422; body: { error: { code: string; message: string; detail?: string } } };

const bodySchema = z.object({
    input: z.unknown().optional(),
    options: z.record(z.string(), z.unknown()).default({}),
});

export async function runApi(tool: AnyTool, body: unknown): Promise<ApiAnswer> {
    const request = bodySchema.safeParse(body);
    if (!request.success)
        return {
            status: 400,
            body: {
                error: {
                    code: 'bad_request',
                    message: 'Send a JSON object with "input" and optional "options".',
                },
            },
        };
    const options = tool.options
        .strict()
        .safeParse(
            Object.fromEntries(
                Object.entries(request.data.options).map(([key, value]) => [
                    key,
                    choiceCase(tool.options.shape[key], value),
                ]),
            ),
        );
    if (!options.success)
        return {
            status: 400,
            body: {
                error: {
                    code: 'bad_options',
                    message: options.error.issues
                        .map((issue) => `${issue.path.join('.') || 'options'}: ${issue.message}`)
                        .join('; '),
                },
            },
        };
    if (tool.input === 'text' && typeof request.data.input !== 'string')
        return {
            status: 400,
            body: { error: { code: 'bad_input', message: '"input" must be a string.' } },
        };
    try {
        const output = await tool.run(request.data.input, options.data, idleContext());
        return { status: 200, body: { output } };
    } catch (error) {
        return {
            status: 422,
            body: {
                error:
                    error instanceof ToolError
                        ? { code: 'tool_error', message: error.message, detail: error.detail }
                        : { code: 'tool_error', message: 'The tool couldn’t run on this input.' },
            },
        };
    }
}
