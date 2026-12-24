import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { minifyCss, minifyHtml } from '@/tools/dev/minify';
import { pretty } from '@/tools/dev/pretty';
import { formatSql, minifySql, SQL_DIALECTS, sqlTokens } from '@/tools/dev/sql';
import { sizeChange, textTool } from '@/tools/dev/text-tool';
import { formatXml, parseXml } from '@/tools/dev/xml';
import { parseYaml, sortKeys, writeYaml } from '@/tools/dev/yaml';

const indent = z.number().int().min(1).max(8).default(2).describe('Spaces for each level');
const tabs = z.boolean().default(false).describe('Indent with tabs instead of spaces');
const width = z
    .number()
    .int()
    .min(40)
    .max(240)
    .default(80)
    .describe('Lines longer than this are broken when possible');
const dialect = z.enum(SQL_DIALECTS).default('sql').describe('The database the SQL is for');

const lined = (extra: string) => (result: string) => [
    countOf(result.split('\n').length, 'line'),
    extra,
];

export const sqlFormatter = textTool({
    id: 'sql-formatter',
    description:
        'Lay SQL out with one clause per line and keywords in the case you pick, for 13 dialects.',
    options: {
        dialect,
        keywordCase: z
            .enum(['upper', 'lower', 'preserve'])
            .default('upper')
            .describe('How keywords such as SELECT are written'),
        indent,
        tabs,
        denseOperators: z
            .boolean()
            .default(false)
            .describe('No spaces around operators, as in a=1'),
    },
    run: (text, options) => formatSql(text, options),
    summary: (result, options) => [
        countOf(result.split('\n').length, 'line'),
        countOf(
            sqlTokens(result, options.dialect).filter((token) => token.text === ';').length || 1,
            'statement',
        ),
    ],
    downloads: ['SQL'],
    api: ['sql', 'format'],
    examples: [
        [
            'select id, name from users where active = 1 order by name',
            {},
            'SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  active = 1\nORDER BY\n  name',
        ],
    ],
});

export const sqlMinifier = textTool({
    id: 'sql-minifier',
    description: 'SQL on one line, without comments or spare spaces; hints and text are kept.',
    options: { dialect },
    run: (text, options) => minifySql(text, options.dialect),
    summary: sizeChange,
    downloads: ['SQL'],
    api: ['sql', 'minify'],
    examples: [
        [
            'SELECT id, name -- who\nFROM users\nWHERE active = 1;',
            {},
            'SELECT id,name FROM users WHERE active=1;',
        ],
    ],
});

export const yamlFormatter = textTool({
    id: 'yaml-formatter',
    description:
        'Check and re-indent YAML, sort its keys, or turn YAML into JSON and JSON into YAML.',
    options: {
        output: z.enum(['YAML', 'JSON']).default('YAML').describe('What to write'),
        indent: z.number().int().min(2).max(8).default(2).describe('Spaces for each level'),
        sortKeys: z
            .boolean()
            .default(false)
            .describe('Sort the keys A to Z; comments and anchors are not kept'),
    },
    run: async (text, options) => {
        const documents = await parseYaml(text);
        const isJson = /^\s*[[{]/.test(text);
        if (options.output === 'YAML' && !options.sortKeys && !isJson)
            return pretty('yaml', 'YAML', text, { tabWidth: options.indent });
        const values = options.sortKeys ? documents.map(sortKeys) : documents;
        if (options.output === 'JSON')
            return JSON.stringify(
                values.length > 1 ? values : (values[0] ?? null),
                null,
                options.indent,
            );
        return values.map((value) => writeYaml(value, options.indent)).join('\n---\n');
    },
    summary: (result, options) => [
        'Valid YAML',
        `${countOf(result.split('\n').length, 'line')} of ${options.output}`,
    ],
    downloads: ['YAML', 'JSON'],
    api: ['yaml', 'format'],
    examples: [
        ['name:   Ada\ntags:\n    - math\n    - code', {}, 'name: Ada\ntags:\n  - math\n  - code'],
        [
            'a: 1\nb: [x, yes]',
            { output: 'JSON' },
            '{\n  "a": 1,\n  "b": [\n    "x",\n    "yes"\n  ]\n}',
        ],
        ['{"b":1,"a":["x"]}', { sortKeys: true }, 'a:\n  - x\nb: 1'],
    ],
});

export const xmlFormatter = textTool({
    id: 'xml-formatter',
    description: 'Indent XML with one element per line; text, comments and CDATA are kept.',
    options: { indent, tabs },
    run: (text, options) => formatXml(text, options.tabs ? '\t' : ' '.repeat(options.indent)),
    summary: lined('Well-formed'),
    downloads: ['XML'],
    api: ['xml', 'format'],
    examples: [
        [
            '<person><name>Ada</name><tags><tag>math</tag></tags></person>',
            {},
            '<person>\n  <name>Ada</name>\n  <tags>\n    <tag>math</tag>\n  </tags>\n</person>',
        ],
    ],
});

export const xmlValidator = textTool({
    id: 'xml-validator',
    description:
        'Check that XML is well-formed with one root element, or say where the first problem is.',
    run: (text) => {
        const document = parseXml(text);
        const root = document.nodes.find((node) => node.kind === 'element');
        const rows: [string, string | number][] = [
            ['Root', root?.kind === 'element' ? root.name : ''],
            ['Elements', document.elements],
            ['Attributes', document.attributes],
            ['Depth', document.depth],
            ['Declaration', /^\s*<\?xml/.test(text.replace(/^\ufeff/, '')) ? 'Yes' : 'No'],
        ];
        return ['Well-formed XML', '', ...rows.map(([k, v]) => `${k.padEnd(12)} ${v}`)].join('\n');
    },
    summary: (_result, _options, input) => [
        'Well-formed',
        countOf(parseXml(input).elements, 'element'),
        'Not checked against a schema',
    ],
    api: ['xml', 'validate'],
    examples: [
        [
            '<a><b c="1"/></a>',
            {},
            'Well-formed XML\n\nRoot         a\nElements     2\nAttributes   1\nDepth        2\nDeclaration  No',
        ],
    ],
});

export const htmlFormatter = textTool({
    id: 'html-formatter',
    description: 'Indent HTML, with its CSS and JavaScript, without changing how it displays.',
    options: { indent, tabs, width },
    run: (text, options) =>
        pretty('html', 'HTML', text, {
            tabWidth: options.indent,
            useTabs: options.tabs,
            printWidth: options.width,
        }),
    summary: lined('Spaces that show are kept'),
    downloads: ['HTML'],
    api: ['html', 'format'],
    examples: [
        [
            '<ul><li><a href="/">Home</a></li><li>About</li></ul>',
            {},
            '<ul>\n  <li><a href="/">Home</a></li>\n  <li>About</li>\n</ul>',
        ],
    ],
});

export const htmlMinifier = textTool({
    id: 'html-minifier',
    description:
        'Remove comments and spare spaces from HTML and its styles; pre, scripts and text are kept.',
    run: minifyHtml,
    summary: sizeChange,
    downloads: ['HTML'],
    api: ['html', 'minify'],
    examples: [
        [
            '<ul>\n  <!-- menu -->\n  <li>Home</li>\n  <li>About</li>\n</ul>',
            {},
            '<ul><li>Home</li><li>About</li></ul>',
        ],
    ],
});

export const cssFormatter = textTool({
    id: 'css-formatter',
    description: 'Indent CSS, SCSS or Less with one declaration per line.',
    options: { indent, tabs, width },
    run: (text, options) =>
        pretty('css', 'CSS', text, {
            tabWidth: options.indent,
            useTabs: options.tabs,
            printWidth: options.width,
        }),
    summary: (result) => [
        countOf(result.split('\n').length, 'line'),
        countOf((result.match(/\{/g) ?? []).length, 'block'),
    ],
    downloads: ['CSS'],
    api: ['css', 'format'],
    examples: [
        [
            'a{color:red;margin:0 auto}@media (min-width:600px){a{color:blue}}',
            {},
            'a {\n  color: red;\n  margin: 0 auto;\n}\n@media (min-width: 600px) {\n  a {\n    color: blue;\n  }\n}',
        ],
    ],
});

export const cssMinifier = textTool({
    id: 'css-minifier',
    description: 'Remove comments, spaces and the last semicolon of each rule from CSS.',
    run: minifyCss,
    summary: sizeChange,
    downloads: ['CSS'],
    api: ['css', 'minify'],
    examples: [
        ['a {\n  color: red;\n  margin: 0 auto;\n} /* end */', {}, 'a{color:red;margin:0 auto}'],
    ],
});

export const javascriptFormatter = textTool({
    id: 'javascript-formatter',
    description: 'Lay out JavaScript, JSX or TypeScript in the standard Prettier style.',
    options: {
        indent,
        tabs,
        width,
        semicolons: z.boolean().default(true).describe('End statements with a semicolon'),
        quotes: z.enum(['Double', 'Single']).default('Double').describe('Quotes around strings'),
    },
    run: (text, options) =>
        pretty('babel-ts', 'code', text, {
            tabWidth: options.indent,
            useTabs: options.tabs,
            printWidth: options.width,
            semi: options.semicolons,
            singleQuote: options.quotes === 'Single',
        }),
    summary: lined('The code parses'),
    downloads: ['JavaScript'],
    api: ['javascript', 'format'],
    examples: [
        [
            "function add(a,b){return a+b}\nconst name='Ada'",
            {},
            'function add(a, b) {\n  return a + b;\n}\nconst name = "Ada";',
        ],
    ],
});

export const graphqlFormatter = textTool({
    id: 'graphql-formatter',
    description: 'Lay out GraphQL queries and schemas the standard way; comments are kept.',
    options: { indent },
    run: (text, options) => pretty('graphql', 'GraphQL', text, { tabWidth: options.indent }),
    summary: lined('Valid syntax'),
    downloads: ['GraphQL'],
    api: ['graphql', 'format'],
    examples: [
        ['query User{user(id:1){name}}', {}, 'query User {\n  user(id: 1) {\n    name\n  }\n}'],
    ],
});
