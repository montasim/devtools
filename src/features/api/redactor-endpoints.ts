import { z } from 'zod';

import { redactText, type RedactionStyle } from '@/features/security/redact';

import type { Endpoint } from './endpoint';

export const REDACTOR_ENDPOINTS: Endpoint[] = [
    {
        slug: 'redact',
        task: 'redact-text',
        summary: 'Redact',
        description:
            'Mask common credentials, email addresses, optional phone and card numbers, and supplied names.',
        input: 'text',
        output: 'text',
        options: z
            .object({
                style: z.enum(['mask', 'placeholder']).default('mask'),
                personalData: z.boolean().default(false),
                names: z
                    .array(z.string().max(200))
                    .max(100)
                    .default([])
                    .describe('Names to match as whole phrases'),
            })
            .strict(),
        secretReply: true,
        run: (options, input) => {
            const { output, count } = redactText(input, {
                style: options.style as RedactionStyle,
                personalData: options.personalData === true,
                names: options.names as string[],
            });
            return {
                view: { kind: 'code', text: output, language: 'text' },
                copy: output,
                filename: 'redacted.txt',
                mime: 'text/plain',
                meta: String(count),
            };
        },
        shape: ({ result }) => ({ output: result.copy, count: Number(result.meta) }),
        example: {
            body: { input: 'Email ada@example.com' },
            result: { output: 'Email [REDACTED]', count: 1 },
        },
    },
];
