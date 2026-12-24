import { parse, stringify, TomlError } from 'smol-toml';
import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { textTool } from '@/tools/dev/text-tool';

type Table = Record<string, unknown>;

function readToml(text: string): Table {
    try {
        return parse(text.replace(/^\ufeff/, ''), { integersAsBigInt: 'asNeeded' });
    } catch (error) {
        if (!(error instanceof TomlError)) throw error;
        const reason = (error.message.split('\n')[0] ?? '').replace(/^Invalid TOML document: /, '');
        throw new ToolError(
            'Not valid TOML',
            `Line ${error.line}, column ${error.column}: ${reason}.`,
        );
    }
}

const isTable = (value: unknown): value is Table =>
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date);

function counts(value: unknown): { tables: number; keys: number } {
    const total = { tables: 0, keys: 0 };
    const kids = isTable(value) ? Object.values(value) : Array.isArray(value) ? value : [];
    if (isTable(value)) total.keys += kids.length;
    for (const kid of kids) {
        const inner = counts(kid);
        total.tables += inner.tables + Number(isTable(kid));
        total.keys += inner.keys;
    }
    return total;
}

export const tomlFormatter = textTool({
    id: 'toml-formatter',
    description: 'Check TOML and write it evenly, or turn it into JSON. Comments are not kept.',
    options: {
        output: z.enum(['TOML', 'JSON']).default('TOML').describe('What to write'),
        indent: z
            .number()
            .int()
            .min(0)
            .max(8)
            .default(2)
            .describe('Spaces for each level of the JSON'),
    },
    run: (text, options) => {
        const table = readToml(text);
        if (options.output === 'TOML') return stringify(table).trim();
        return JSON.stringify(
            table,
            (_key, value: unknown) =>
                typeof value === 'bigint'
                    ? String(value)
                    : typeof value === 'number' && !Number.isFinite(value)
                      ? String(value)
                      : value,
            options.indent,
        );
    },
    summary: (_result, options, input) => {
        const { tables, keys } = counts(readToml(input));
        return [
            'Valid TOML',
            countOf(tables, 'table'),
            countOf(keys, 'key'),
            ...(options.output === 'TOML' && /(^|\s)#/.test(input)
                ? ['Comments are not kept']
                : []),
        ];
    },
    downloads: ['TOML', 'JSON'],
    api: ['toml', 'format'],
    examples: [
        ['a=1\n[b]\nc = [ 1,2 ]', {}, 'a = 1\n\n[b]\nc = [ 1, 2 ]'],
        ['[b]\nd = 1979-05-27', { output: 'JSON', indent: 0 }, '{"b":{"d":"1979-05-27"}}'],
    ],
});
