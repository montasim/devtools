import { redactText } from '@/features/security/redact';

import { type Endpoint, noOptions } from './endpoint';

export const REDACTOR_ENDPOINTS: Endpoint[] = [
    {
        slug: 'redact',
        task: 'redact-text',
        summary: 'Redact',
        description:
            'Mask common credentials and email addresses. Review the output for sensitive values the patterns miss.',
        input: 'text',
        output: 'text',
        options: noOptions,
        secretReply: true,
        run: (_options, input) => {
            const { output, count } = redactText(input);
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
