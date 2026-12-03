import { z } from 'zod';

import { JQ_FLAGS, JQ_TIMEOUT_MS, runJq, type JqFlag } from '@/features/jq/jq';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

const FLAGS = JQ_FLAGS.map((f) => f.value) as [JqFlag, ...JqFlag[]];

/** The REST API of jq: the same jq 1.8 build as the page, stopped after a time limit. */
export const JQ_ENDPOINTS: Endpoint[] = [
    {
        slug: 'run',
        task: 'jq-run',
        summary: 'Run',
        description: `Run a jq filter over JSON (jq 1.8). A filter that runs longer than ${JQ_TIMEOUT_MS / 1000} s is stopped.`,
        input: 'json',
        inputAbout: 'JSON text, or any JSON value (several values in a row with slurp)',
        output: 'json',
        options: z.object({
            filter: z.string().min(1).max(5000).describe('The jq filter, like .items[] | .name'),
            flags: z
                .array(z.enum(FLAGS))
                .default([])
                .describe(`Any of: ${JQ_FLAGS.map((f) => `${f.value} (${f.flag})`).join(', ')}`),
        }),
        run: async (o, input) => {
            const r = await runJq(input, o.filter as string, o.flags as JqFlag[]);
            return carrying(r.output, 'jq-output.json', r, 'application/json');
        },
        shape: asData,
        example: {
            body: {
                input: {
                    items: [
                        { name: 'Ada', price: 8 },
                        { name: 'Bo', price: 12 },
                    ],
                },
                options: { filter: '.items[] | select(.price < 10) | .name', flags: ['raw'] },
            },
            result: { output: 'Ada', results: 1 },
        },
    },
];
