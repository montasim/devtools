import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const LIMIT = 200_000;

export async function countTokens(text: string) {
    const { encode } = await import('gpt-tokenizer/encoding/o200k_base');
    return encode(text, { disallowedSpecial: new Set() }).length;
}

export const tokenCounter = defineTool({
    id: 'token-counter',
    description:
        'Count the tokens in the text with the o200k_base tokenizer used by current GPT models, and how much of a context window is left. Other model families count within about 20%.',
    input: 'text',
    output: 'text',
    options: z.object({
        context: z
            .number()
            .int()
            .min(1)
            .max(10_000_000)
            .default(128_000)
            .describe('The model’s context window, in tokens'),
        expectedOutput: z
            .number()
            .int()
            .min(0)
            .max(10_000_000)
            .default(0)
            .describe('Tokens you expect the model to write back'),
    }),
    run: async (text: string, options) => {
        if (!text.trim())
            throw new ToolError('Nothing to count', 'The input is empty. Paste or type text.');
        if (text.length > LIMIT)
            throw new ToolError(
                'Text too long',
                `Use at most ${LIMIT.toLocaleString('en')} characters.`,
            );
        const tokens = await countTokens(text);
        const used = tokens + options.expectedOutput;
        const share = (used / options.context) * 100;
        return [
            `${countOf(tokens, 'token')} in the text`,
            ...(options.expectedOutput
                ? [`${countOf(options.expectedOutput, 'token')} expected back`]
                : []),
            `Context window ${options.context.toLocaleString('en')} · ${share < 0.01 ? '<0.01' : share.toFixed(2)}% used`,
            used > options.context
                ? `${(used - options.context).toLocaleString('en')} tokens over the limit`
                : `${(options.context - used).toLocaleString('en')} tokens left`,
        ].join('\n');
    },
    summary: () => ['o200k_base tokenizer · other models within about 20%'],
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'token-counter', slug: 'count' },
    examples: [
        {
            input: 'hello world',
            options: { context: 20, expectedOutput: 3 },
            result: '2 tokens in the text\n3 tokens expected back\nContext window 20 · 25.00% used\n15 tokens left',
        },
    ],
});

void Promise.all(
    tokenCounter.examples.map(async (example) => {
        const got = await tokenCounter.run(
            example.input,
            tokenCounter.options.parse(example.options),
            idleContext(),
        );
        console.assert(got === example.result, `token counter: ${got}`);
    }),
);
