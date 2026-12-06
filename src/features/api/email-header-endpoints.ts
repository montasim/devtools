import { analyzeEmailHeaders, MAX_EMAIL_HEADERS } from '@/features/email/email-headers';

import { type Endpoint, noOptions } from './endpoint';

export const EMAIL_HEADER_ENDPOINTS: Endpoint[] = [
    {
        slug: 'analyze',
        task: 'mail-analyze',
        summary: 'Analyze email headers',
        description:
            'Read delivery hops, timestamps and recorded SPF, DKIM, DMARC and ARC results from email headers.',
        input: 'text',
        inputAbout: 'raw email headers',
        maxInput: MAX_EMAIL_HEADERS,
        output: 'json',
        options: noOptions,
        run: (_options, input) => {
            const report = analyzeEmailHeaders(input);
            if (!report.headerCount) throw new Error('No email headers found.');
            const text = JSON.stringify(report, null, 2);
            return {
                view: { kind: 'code', language: 'json', text },
                copy: text,
                filename: 'email-header-analysis.json',
                mime: 'application/json',
            };
        },
        shape: ({ result }) => JSON.parse(result.copy ?? '{}'),
        example: {
            body: {
                input: 'Authentication-Results: mx.example.test; spf=pass; dkim=pass; dmarc=pass',
            },
            result: {
                headerCount: 1,
                hops: [],
                auth: ['spf', 'dkim', 'dmarc'].map((method) => ({
                    method,
                    result: 'pass',
                    server: 'mx.example.test',
                    source: 'Authentication-Results',
                })),
                totalDelayMs: null,
            },
        },
    },
];
