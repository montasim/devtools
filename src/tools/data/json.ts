import { z } from 'zod';

import {
    JsonProblem,
    readJson,
    shapeOf,
    sortNode,
    valueOf,
    writeJson,
    type JsonNode,
} from '@/lib/json-tree';
import { repairJson } from '@/lib/json-repair';
import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { schemaCheck, schemaOf } from '@/tools/data/schema';
import { typescriptOf } from '@/tools/data/typescript';
import { bytesOf, fail, sizeChange, textTool } from '@/tools/dev/text-tool';
import { parseYaml, writeYaml, type YamlValue } from '@/tools/dev/yaml';

const indent = z
    .number()
    .int()
    .min(0)
    .max(8)
    .default(2)
    .describe('Spaces for each level; 0 writes one line');

export function parseJson(text: string, what = 'Not valid JSON') {
    try {
        return readJson(text);
    } catch (error) {
        if (error instanceof JsonProblem) throw new ToolError(what, `${error.message}.`);
        throw error;
    }
}

const nodeOf = (text: string) => parseJson(text).node;

const shapeText = (node: JsonNode) => {
    const shape = shapeOf(node);
    return [
        countOf(shape.values, 'value'),
        countOf(shape.keys, 'key'),
        countOf(shape.depth, 'level'),
    ];
};

export const jsonStudio = textTool({
    id: 'json-studio',
    description:
        'Check and format JSON with the indent you pick, sort its keys, and repair comments, trailing commas, quotes and Python words.',
    options: {
        indent,
        sortKeys: z.boolean().default(false).describe('Sort the keys A to Z at every level'),
        repair: z
            .boolean()
            .default(false)
            .describe(
                'Remove comments and trailing commas, and put single-quoted text, bare keys and words such as True and None the way JSON writes them',
            ),
    },
    run: (text, options) => {
        const node = nodeOf(options.repair ? repairJson(text).text : text);
        return writeJson(options.sortKeys ? sortNode(node) : node, options.indent);
    },
    summary: (_result, options, input) => {
        if (!options.repair) return ['Valid JSON', ...shapeText(nodeOf(input))];
        const { text, fixes } = repairJson(input);
        return [
            fixes.length ? 'Repaired' : 'Nothing to repair',
            ...fixes,
            ...shapeText(nodeOf(text)),
        ];
    },
    downloads: ['JSON'],
    api: ['json', 'format'],
    examples: [
        ['{"b":1,"a":[1.50,true]}', {}, '{\n  "b": 1,\n  "a": [\n    1.50,\n    true\n  ]\n}'],
        ['{"b":1,"a":2}', { sortKeys: true, indent: 0 }, '{"a":2,"b":1}'],
        [
            "{name: 'Ada', active: True, /* new */ tags: ['x',],}",
            { repair: true, indent: 0 },
            '{"name":"Ada","active":true,"tags":["x"]}',
        ],
    ],
});

export const jsonValidator = textTool({
    id: 'json-validator',
    description:
        'Check JSON: the line and column of the first mistake, or what the document holds and any repeated keys.',
    run: (text) => {
        const { node, repeats } = parseJson(text);
        const shape = shapeOf(node);
        return [
            'Valid JSON',
            '',
            `Starts with   ${node.kind === 'literal' ? String(node.value) : node.kind}`,
            `Values        ${shape.values.toLocaleString('en')}`,
            `Keys          ${shape.keys.toLocaleString('en')}`,
            `Levels        ${shape.depth}`,
            `Size          ${bytesOf(text).length.toLocaleString('en')} bytes`,
            ...(repeats.length
                ? [
                      '',
                      'Repeated keys (most readers keep only the last one)',
                      ...repeats.slice(0, 100).map(({ key, line }) => `  Line ${line}: "${key}"`),
                      ...(repeats.length > 100 ? [`  … and ${repeats.length - 100} more`] : []),
                  ]
                : []),
        ].join('\n');
    },
    summary: (_result, _options, input) => {
        const { repeats } = parseJson(input);
        return [
            'Valid JSON',
            repeats.length ? countOf(repeats.length, 'repeated key') : 'No repeated keys',
        ];
    },
    api: ['json', 'validate'],
    examples: [
        [
            '{"a":1,"a":2}',
            {},
            'Valid JSON\n\nStarts with   object\nValues        2\nKeys          2\nLevels        1\nSize          13 bytes\n\nRepeated keys (most readers keep only the last one)\n  Line 1: "a"',
        ],
    ],
});

export const jsonViewer = textTool({
    id: 'json-viewer',
    description: 'Open JSON as a tree you can fold, search and query with JSONPath.',
    run: (text) => writeJson(nodeOf(text), 2),
    summary: (_result, _options, input) => ['Valid JSON', ...shapeText(nodeOf(input))],
    downloads: ['JSON'],
    api: ['json', 'view'],
    examples: [['{"a":[]}', {}, '{\n  "a": []\n}']],
});

export const jsonMinifier = textTool({
    id: 'json-minifier',
    description: 'JSON without spaces or line breaks; every value stays exactly as written.',
    run: (text) => writeJson(nodeOf(text), 0),
    summary: sizeChange,
    downloads: ['JSON'],
    api: ['json', 'minify'],
    examples: [['{\n  "a": 1.0,\n  "b": [ ]\n}', {}, '{"a":1.0,"b":[]}']],
});

export const jsonSortKeys = textTool({
    id: 'json-sort-keys',
    description: 'Sort the keys of every object A to Z; lists keep their order.',
    options: { indent },
    run: (text, options) => writeJson(sortNode(nodeOf(text)), options.indent),
    summary: (_result, _options, input) => [
        `${countOf(shapeOf(nodeOf(input)).keys, 'key')} sorted A to Z`,
        'Lists keep their order',
    ],
    downloads: ['JSON'],
    api: ['json', 'sort-keys'],
    examples: [['{"b":{"d":1,"c":2},"a":[2,1]}', { indent: 0 }, '{"a":[2,1],"b":{"c":2,"d":1}}']],
});

const pathKey = (key: string) => key.replace(/[\\.]/g, '\\$&');

function flatEntries(node: JsonNode, path: string, into: [string, JsonNode][]) {
    const kids: [string, JsonNode][] =
        node.kind === 'object'
            ? node.entries
            : node.kind === 'array'
              ? node.items.map((item, index) => [String(index), item])
              : [];
    if (!kids.length) into.push([path, node]);
    for (const [key, item] of kids)
        flatEntries(item, path ? `${path}.${pathKey(key)}` : pathKey(key), into);
    return into;
}

const isList = (node: JsonNode) => node.kind === 'object' || node.kind === 'array';

export const jsonFlatten = textTool({
    id: 'json-flatten',
    description: 'Turn nested JSON into one level, with paths such as user.roles.0 as the keys.',
    options: { indent },
    run: (text, options) => {
        const node = nodeOf(text);
        if (!isList(node))
            fail('Nothing to flatten', 'The JSON is a single value, not an object or list.');
        const entries =
            node.kind === 'array' && !node.items.length ? [] : flatEntries(node, '', []);
        return writeJson(
            { kind: 'object', entries: entries.filter(([key]) => key !== '') },
            options.indent,
        );
    },
    summary: (result, _options, input) => [
        `${countOf(shapeOf(nodeOf(input)).depth, 'level')} → ${countOf(shapeOf(nodeOf(result)).keys, 'key')}`,
        'Joined with “.”',
    ],
    downloads: ['JSON'],
    api: ['json', 'flatten'],
    examples: [
        [
            '{"user":{"name":"Ada","roles":["admin"]},"a.b":{}}',
            { indent: 0 },
            '{"user.name":"Ada","user.roles.0":"admin","a\\\\.b":{}}',
        ],
    ],
});

type Branch = Map<string, Branch | JsonNode>;

function grow(entries: [string, JsonNode][]): JsonNode {
    const root: Branch = new Map();
    for (const [path, item] of entries) {
        const keys = (path.match(/(?:\\.|[^.\\])+|(?<=^|\.)(?=\.|$)/g) ?? [path]).map((key) =>
            key.replace(/\\(.)/g, '$1'),
        );
        let branch = root;
        keys.forEach((key, index) => {
            const held = branch.get(key);
            if (index === keys.length - 1) {
                if (held !== undefined)
                    fail(
                        'Two keys clash',
                        `“${path}” is a value and also has keys below it, or is there twice.`,
                    );
                branch.set(key, item);
                return;
            }
            if (held !== undefined && !(held instanceof Map))
                fail(
                    'Two keys clash',
                    `“${keys.slice(0, index + 1).join('.')}” is a value and also has “${path}” below it.`,
                );
            const next: Branch = held instanceof Map ? held : new Map();
            branch.set(key, next);
            branch = next;
        });
    }
    const build = (branch: Branch): JsonNode => {
        const list = [...branch].map(([key, item]): [string, JsonNode] => [
            key,
            item instanceof Map ? build(item) : item,
        ]);
        const numbers = list.every(
            ([key]) => /^(0|[1-9]\d*)$/.test(key) && Number(key) < list.length,
        );
        return numbers && list.length
            ? {
                  kind: 'array',
                  items: list.sort(([a], [b]) => Number(a) - Number(b)).map(([, item]) => item),
              }
            : { kind: 'object', entries: list };
    };
    return build(root);
}

export const jsonUnflatten = textTool({
    id: 'json-unflatten',
    description: 'Rebuild nested JSON from one level of dotted keys such as user.roles.0.',
    options: { indent },
    run: (text, options) => {
        const node = nodeOf(text);
        if (node.kind !== 'object')
            throw new ToolError(
                'Not a flat object',
                'Paste an object with keys such as "user.name".',
            );
        return writeJson(node.entries.length ? grow(node.entries) : node, options.indent);
    },
    summary: (result, _options, input) => [
        `${countOf(shapeOf(nodeOf(input)).keys, 'key')} → ${countOf(shapeOf(nodeOf(result)).depth, 'level')}`,
        'Split on “.”',
    ],
    downloads: ['JSON'],
    api: ['json', 'unflatten'],
    examples: [
        [
            '{"user.name":"Ada","user.roles.0":"admin","a\\\\.b":1}',
            { indent: 0 },
            '{"user":{"name":"Ada","roles":["admin"]},"a.b":1}',
        ],
    ],
});

export const jsonEscape = textTool({
    id: 'json-escape',
    description: 'Turn JSON or any text into one quoted string, ready to put inside JSON or code.',
    run: (text) => JSON.stringify(text),
    summary: (result, _options, input) => [
        `${countOf((input.match(/"/g) ?? []).length, 'quote')} and ${countOf((input.match(/\n/g) ?? []).length, 'line break')} escaped`,
        countOf([...result].length, 'character'),
    ],
    api: ['json', 'escape'],
    examples: [['{"a":"x\\ny"}', {}, '"{\\"a\\":\\"x\\\\ny\\"}"']],
});

export const jsonUnescape = textTool({
    id: 'json-unescape',
    description: 'Turn an escaped string back into the text or JSON it holds.',
    run: (text) => {
        const trimmed = text.trim();
        const quoted = trimmed.startsWith('"') ? trimmed : `"${trimmed.replace(/\r?\n/g, '\\n')}"`;
        const { node } = parseJson(quoted, 'Not an escaped string');
        if (node.kind !== 'string')
            throw new ToolError(
                'Not an escaped string',
                'Paste text such as "{\\"name\\":\\"Ada\\"}".',
            );
        return node.value;
    },
    summary: (result) => {
        try {
            readJson(result);
            return ['Holds valid JSON', countOf(result.split('\n').length, 'line')];
        } catch {
            return ['Holds text', countOf(result.split('\n').length, 'line')];
        }
    },
    downloads: ['Text', 'JSON'],
    api: ['json', 'unescape'],
    examples: [
        ['"{\\"a\\":\\"x\\\\ny\\"}"', {}, '{"a":"x\\ny"}'],
        ['say \\"hi\\"', {}, 'say "hi"'],
    ],
});

export const jsonToTypescript = textTool({
    id: 'json-to-typescript',
    description:
        'Write TypeScript interfaces for JSON; keys missing from some items become optional.',
    options: {
        rootName: z.string().default('Root').describe('The name of the outer type'),
    },
    run: (text, options) => typescriptOf(valueOf(nodeOf(text)), options.rootName),
    summary: (result) => [
        countOf((result.match(/^export interface /gm) ?? []).length, 'interface'),
        'Nested objects get their own type',
    ],
    downloads: ['TypeScript (.ts)'],
    api: ['json', 'typescript'],
    examples: [
        [
            '{"user":{"name":"Ada"},"tags":["a",1],"rows":[{"id":1},{"id":2,"x-y":null}]}',
            {},
            'export interface Root {\n  user: User;\n  tags: (string | number)[];\n  rows: Row[];\n}\n\nexport interface User {\n  name: string;\n}\n\nexport interface Row {\n  id: number;\n  "x-y"?: null;\n}',
        ],
    ],
});

export const jsonSchemaGenerator = textTool({
    id: 'json-schema-generator',
    description: 'Write a JSON Schema (draft 2020-12) for JSON, or check JSON against a schema.',
    options: {
        mode: z
            .enum(['generate', 'check'])
            .default('generate')
            .describe('Write a schema for the JSON, or check the JSON against one'),
        schema: z.string().default('').describe('The JSON Schema to check against, in Check mode'),
    },
    run: (text, options) => {
        const value = valueOf(nodeOf(text));
        if (options.mode === 'generate') return JSON.stringify(schemaOf(value), null, 2);
        if (!options.schema.trim())
            fail('Add the schema', 'Paste the JSON Schema in Schema to check the JSON against it.');
        const schema = valueOf(parseJson(options.schema, 'The schema isn’t valid JSON').node);
        const { problems, unchecked } = schemaCheck(value, schema);
        return [
            problems.length
                ? `${countOf(problems.length, 'problem')} found`
                : 'Valid: the JSON matches the schema',
            ...problems.map(({ path, message }) => `${path}  ${message}`),
            ...(unchecked.length ? ['', `Not checked: ${unchecked.join(', ')}`] : []),
        ].join('\n');
    },
    summary: (result, options) =>
        options.mode === 'check'
            ? [result.split('\n')[0] ?? '']
            : ['Schema written', 'Draft 2020-12', 'A key is required when every item has it'],
    downloads: ['JSON', 'Text'],
    api: ['json', 'schema'],
    examples: [
        [
            '[{"id":1,"tag":"a"},{"id":2.5}]',
            {},
            '{\n  "$schema": "https://json-schema.org/draft/2020-12/schema",\n  "type": "array",\n  "items": {\n    "type": "object",\n    "properties": {\n      "id": {\n        "type": "number"\n      },\n      "tag": {\n        "type": "string"\n      }\n    },\n    "required": [\n      "id"\n    ]\n  }\n}',
        ],
        [
            '{"age":-1}',
            {
                mode: 'check',
                schema: '{"required":["name"],"properties":{"age":{"minimum":0}}}',
            },
            '2 problems found\n$  is missing the required key “name”\n$.age  should be 0 or more',
        ],
    ],
});

const DIRECTIONS = ['YAML → JSON', 'JSON → YAML'] as const;

export const yamlToJson = textTool({
    id: 'yaml-to-json',
    description: 'Turn YAML into JSON, or JSON into YAML; anchors and merge keys are filled in.',
    options: {
        direction: z.enum(DIRECTIONS).default('YAML → JSON').describe('Which way to convert'),
        indent,
    },
    run: async (text, options) => {
        if (options.direction === 'JSON → YAML')
            return writeYaml(valueOf(nodeOf(text)) as YamlValue, Math.max(2, options.indent));
        const documents = await parseYaml(text);
        return JSON.stringify(
            documents.length > 1 ? documents : (documents[0] ?? null),
            null,
            options.indent,
        );
    },
    summary: (result, options) => [
        options.direction === 'JSON → YAML' ? 'Valid JSON' : 'Valid YAML',
        countOf(result.split('\n').length, 'line'),
    ],
    downloads: ['JSON', 'YAML'],
    api: ['yaml', 'to-json'],
    examples: [
        ['name: Ada\ntags: [a, 1]', { indent: 0 }, '{"name":"Ada","tags":["a",1]}'],
        ['{"name":"Ada","on":"yes"}', { direction: 'JSON → YAML' }, 'name: Ada\n"on": "yes"'],
    ],
});
