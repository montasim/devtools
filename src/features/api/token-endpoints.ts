import { z } from 'zod';

import {
    countTokens,
    DEFAULT_TOKEN_CONTEXT,
    TOKEN_INPUT_LIMIT,
} from '@/features/utilities/token-count';

import type { Endpoint } from './endpoint';

export const TOKEN_ENDPOINTS: Endpoint[] = [
    {
        slug: 'count',
        task: 'token-count',
        summary: 'Count tokens',
        description:
            'Count raw text with o200k_base, calculate context use, and estimate counts for other model families.',
        input: 'text',
        output: 'json',
        maxInput: TOKEN_INPUT_LIMIT,
        options: z.object({
            context: z.number().int().min(1).max(10_000_000).default(DEFAULT_TOKEN_CONTEXT),
            expectedOutput: z.number().int().min(0).max(10_000_000).default(0),
        }),
        run: async (options, input) => {
            const data = await countTokens(input, {
                context: Number(options.context),
                expectedOutput: Number(options.expectedOutput),
            });
            const text = JSON.stringify(data, null, 2);
            return {
                view: { kind: 'code', language: 'json', text },
                copy: text,
                filename: 'token-count.json',
                mime: 'application/json',
            };
        },
        shape: ({ result }) => JSON.parse(result.copy ?? '{}'),
        example: {
            body: { input: 'hello world', options: { context: 20, expectedOutput: 3 } },
            result: {
                encoding: 'o200k_base',
                inputTokens: 2,
                expectedOutput: 3,
                context: 20,
                contextUsedPercent: 25,
                estimates: { claude: 2, gemini: 2, llama: 2 },
            },
        },
    },
];
