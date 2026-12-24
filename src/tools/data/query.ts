import { z } from 'zod';

import { queryJsonPath, JsonPathError, pathOf } from '@/lib/json-path';
import { writeJson } from '@/lib/json-tree';
import { countOf } from '@/lib/text-tools';
import { parseJson } from '@/tools/data/json';
import { ToolError } from '@/tools/define';
import { fail, textTool } from '@/tools/dev/text-tool';

function find(text: string, path: string) {
    const { node } = parseJson(text);
    if (!path.trim())
        throw new ToolError('Type a JSONPath', 'Start with $, such as $.items[*].name or $..id.');
    try {
        return queryJsonPath(node, path);
    } catch (error) {
        if (error instanceof JsonPathError)
            throw new ToolError('The path isn’t right', `${error.message}.`);
        throw error;
    }
}

export const jsonpathTester = textTool({
    id: 'jsonpath-tester',
    description: 'Run a JSONPath query on JSON and get the values or the paths it matches.',
    options: {
        path: z.string().default('').describe('The JSONPath, starting with $'),
        show: z
            .enum(['values', 'paths'])
            .default('values')
            .describe('Show the matched values or where each one is'),
    },
    run: (text, options) => {
        const matches = find(text, options.path);
        return options.show === 'paths'
            ? matches.map((match) => pathOf(match.path)).join('\n') || 'No matches'
            : writeJson({ kind: 'array', items: matches.map((match) => match.node) }, 2);
    },
    summary: (_result, options, input) => {
        const found = find(input, options.path).length;
        return [found ? countOf(found, 'match', 'matches') : 'No matches'];
    },
    downloads: ['JSON', 'Text'],
    api: ['json', 'path'],
    examples: [
        [
            '{"items":[{"id":1,"price":5},{"id":2,"price":15}]}',
            { path: '$.items[?(@.price > 10)].id' },
            '[\n  2\n]',
        ],
        ['{"a":[{"b":1},{"b":2}]}', { path: '$..b', show: 'paths' }, '$.a[0].b\n$.a[1].b'],
    ],
});

const FLAGS = { raw: '-r', compact: '-c', slurp: '-s', sort: '-S' } as const;
const flag = (what: string) => z.boolean().default(false).describe(what);

export const jqPlayground = textTool({
    id: 'jq-playground',
    description: 'Run a jq 1.8 filter on JSON, with the raw, compact, slurp and sort-keys flags.',
    options: {
        filter: z.string().default('').describe('The jq filter, such as .items[] | .name'),
        raw: flag('Write text without quotes (-r)'),
        compact: flag('One line for each result (-c)'),
        slurp: flag('Read every JSON value into one list (-s)'),
        sort: flag('Sort the keys of objects (-S)'),
    },
    run: async (text, options, context) => {
        if (!options.filter.trim())
            fail('Type a jq filter', 'Such as .items[] | .name, or . for the whole document.');
        const chosen = (['raw', 'compact', 'slurp', 'sort'] as const)
            .filter((name) => options[name])
            .map((name) => FLAGS[name]);
        const { runJq } = await import('@/lib/jq');
        const answer = await runJq(
            text.replace(/^\ufeff/, ''),
            options.filter,
            chosen,
            context.signal,
        );
        if (answer.problem) throw new ToolError('jq stopped', answer.problem);
        return answer.output;
    },
    summary: (result) => [
        'jq 1.8',
        result ? countOf(result.split('\n').length, 'line') : 'No results',
    ],
    downloads: ['JSON', 'Text'],
    api: ['jq', 'run'],
    examples: [
        [
            '{"items":[{"n":"Ada","t":5},{"n":"Bo","t":50}]}',
            { filter: '.items[] | select(.t > 10) | .n', raw: true },
            'Bo',
        ],
    ],
});
