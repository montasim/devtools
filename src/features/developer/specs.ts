import { numberField, type Field } from '@/features/design/specs';

const entries = [
    [
        'regex',
        'patterns',
        'Regex Patterns',
        'Search ready-to-use patterns and copy their source.',
        'email',
    ],
    [
        'regex',
        'split',
        'Regex Splitter',
        'Split text at the regular expression, preserving JavaScript capture semantics.',
        'red,blue',
    ],
    [
        'regex',
        'extract',
        'Regex Match Extractor',
        'Extract matches or capture groups in order.',
        'Order 42',
    ],
    [
        'developer-reference',
        'browser',
        'Browser Info',
        'Inspect screen dimensions and capabilities reported by this browser.',
        '',
    ],
    [
        'developer-reference',
        'keyboard',
        'Keyboard Inspector',
        'Inspect keys, physical codes and modifiers from a focused input.',
        '',
    ],
    ['text-bytes', 'hex-encode', 'Hex Encoder', 'Convert text to hexadecimal UTF-8 bytes.', 'Aé'],
    [
        'text-bytes',
        'hex-decode',
        'Hex Decoder',
        'Decode hexadecimal UTF-8 bytes into text.',
        '41 c3 a9',
    ],
    [
        'text-bytes',
        'binary',
        'Text ⇄ Binary',
        'Convert text and eight-bit binary UTF-8 bytes.',
        'A',
    ],
    [
        'text-bytes',
        'ascii',
        'Text ⇄ ASCII Codes',
        'Convert text and decimal UTF-8 byte values.',
        'A',
    ],
    ['text-bytes', 'octal', 'Text ⇄ Octal', 'Convert text and octal UTF-8 byte values.', 'A'],
    [
        'text-bytes',
        'unicode-escape',
        'Unicode Escape Converter',
        'Convert between text and Unicode escape sequences.',
        'A',
    ],
    [
        'text-bytes',
        'code-points',
        'Text ⇄ Unicode Code Points',
        'Convert between text and U+ code point notation.',
        'A',
    ],
    ['text-bytes', 'base32', 'Base32 Encode / Decode', 'Encode and decode RFC 4648 Base32.', 'foo'],
    ['text-bytes', 'rot13', 'ROT13', 'Rotate Latin letters by 13 positions.', 'Abc'],
    [
        'text-bytes',
        'morse',
        'Morse Code Translator',
        'Translate text and international Morse code.',
        'SOS',
    ],
    [
        'url-encode',
        'parse',
        'URL Parser',
        'Inspect a URL and its protocol, host, path, query and fragment.',
        'https://example.com/a',
    ],
    [
        'url-encode',
        'clean-utm',
        'UTM Cleaner',
        'Remove UTM campaign parameters while keeping other parameters.',
        'https://example.com/?utm_source=test',
    ],
    [
        'url-encode',
        'query-build',
        'Query String Builder',
        'Encode repeated or blank parameters using one key=value per line.',
        'q=hello world',
    ],
    [
        'url-encode',
        'query-parse',
        'Query String Parser',
        'Decode a query string or URL into ordered key-value pairs.',
        'q=1&q=2',
    ],
    [
        'curl',
        'generate',
        'cURL Generator',
        'Generate a command from a method, URL, headers and body.',
        'https://example.com/',
    ],
    [
        'curl',
        'fetch',
        'fetch() Code Generator',
        'Turn a request into JavaScript fetch code.',
        'https://example.com/',
    ],
    [
        'curl',
        'axios',
        'Axios Code Generator',
        'Turn a request into Axios code.',
        'https://example.com/',
    ],
    [
        'curl',
        'httpie',
        'HTTPie Command Generator',
        'Turn a request into an HTTPie command.',
        'https://example.com/',
    ],
    [
        'http-headers',
        'reference',
        'HTTP Headers Reference',
        'Find common request and response headers and their purpose.',
        'Content-Type',
    ],
    [
        'project-files',
        'git-reference',
        'Git Command Reference',
        'Find everyday commands and ways to undo changes.',
        'git status',
    ],
    [
        'project-files',
        'conventional-commit',
        'Conventional Commit Builder',
        'Build a commit message with a type, scope and breaking-change notes.',
        'Update the documentation',
    ],
    [
        'project-files',
        'github-url',
        'GitHub URL Parser',
        'Read GitHub repository and file URLs and build related links.',
        'https://github.com/octocat/Hello-World',
    ],
    [
        'sql',
        'insert',
        'SQL INSERT Generator',
        'Build batched INSERT statements from CSV or JSON for four SQL dialects.',
        'id,name\n1,Ada',
    ],
    [
        'sql',
        'in-clause',
        'SQL IN Clause Generator',
        'Build a quoted IN clause from lines, CSV, or a JSON array.',
        'apple\npear',
    ],
    [
        'sample',
        'mock-json',
        'Mock JSON Generator',
        'Generate repeatable JSON records from a schema.',
        '{"type":"object","properties":{"id":{"const":1}}}',
    ],
    [
        'ip',
        'split-subnet',
        'Subnet Splitter',
        'Split an IPv4 or IPv6 network into equal smaller subnets.',
        '192.0.2.0/24',
    ],
    [
        'ip',
        'range-to-cidr',
        'IP Range to CIDR',
        'Cover an inclusive IPv4 or IPv6 range with the fewest CIDR blocks.',
        '192.0.2.0\n192.0.2.3',
    ],
    [
        'ip',
        'convert',
        'IP Address Converter',
        'Convert IPv4 addresses between dotted decimal, integer, hex, binary and mapped IPv6.',
        '192.0.2.1',
    ],
] as const;
export type DeveloperSpec = (typeof entries)[number];
export type DeveloperSlug = DeveloperSpec[1];
export type DeveloperTask = `developer-${DeveloperSlug}`;
export const DEVELOPER_SPECS = entries;
export const DEVELOPER_TASKS = entries.map((entry) => `developer-${entry[1]}` as const);
export const developerTask = (slug: DeveloperSlug): DeveloperTask => `developer-${slug}`;
export const isDeveloperTask = (task: string): task is DeveloperTask =>
    DEVELOPER_TASKS.includes(task as DeveloperTask);
export const specFor = (task: DeveloperTask) =>
    entries.find((entry) => developerTask(entry[1]) === task)!;

const option = (key: string, label: string, initial: string, choices: string[]): Field => ({
    kind: 'choice',
    key,
    label,
    initial,
    choices,
});
const field = (key: string, label: string, initial = '', max = 120, multiline = false): Field => ({
    kind: multiline ? 'multiline' : 'text',
    key,
    label,
    initial,
    max,
});
const direction = option('direction', 'Direction', 'Encode', ['Encode', 'Decode']);
const dialect = option('dialect', 'SQL dialect', 'PostgreSQL', [
    'PostgreSQL',
    'MySQL',
    'SQLite',
    'SQL Server',
]);
const sqlType = option('type', 'Value type', 'Text', ['Text', 'Number', 'Auto']);
const sourceFormat = option('source', 'Input format', 'Lines', ['Lines', 'CSV', 'JSON']);
const requestS = [
    option('method', 'Method', 'GET', ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']),
    field('headers', 'Headers (Name: value)', '', 8192, true),
    field('body', 'Request body', '', 16000, true),
];
const regexp = (pattern: string, flags: string) => [
    field('pattern', 'Pattern', pattern, 500),
    field('flags', 'Flags', flags, 8),
];
const settings: Partial<Record<DeveloperSlug, Field[]>> = {
    split: regexp(',', 'g'),
    extract: [...regexp('\\d+', 'g'), field('group', 'Capture group', '0', 80)],
    binary: [direction],
    ascii: [direction],
    octal: [direction],
    'unicode-escape': [direction],
    'code-points': [direction],
    base32: [direction],
    morse: [direction],
    generate: requestS,
    fetch: requestS,
    axios: requestS,
    httpie: requestS,
    'conventional-commit': [
        field('type', 'Commit type', 'feat', 20),
        field('scope', 'Scope'),
        field('body', 'Description body', '', 4000, true),
        field('breaking', 'Breaking change notes', '', 2000, true),
        field('footer', 'Footers', '', 2000, true),
    ],
    'github-url': [field('ref', 'Branch or tag override')],
    insert: [
        option('source', 'Input format', 'CSV', ['CSV', 'JSON']),
        field('table', 'Table name', 'items'),
        dialect,
        option('create', 'Create table', 'No', ['No', 'Yes']),
        numberField('batch', 'Rows per statement', 100, 1, 1000),
    ],
    'in-clause': [
        sourceFormat,
        dialect,
        sqlType,
        option('unique', 'Drop duplicates', 'Yes', ['Yes', 'No']),
    ],
    'mock-json': [
        numberField('count', 'Records', 3, 1, 200),
        numberField('seed', 'Seed', 1, 0, 2147483647),
    ],
    'split-subnet': [numberField('prefix', 'New prefix length', 26, 0, 128)],
};
export function fieldsFor(slug: DeveloperSlug): readonly Field[] {
    return settings[slug] ?? [];
}
export const isDeviceTool = (slug: DeveloperSlug) => slug === 'browser' || slug === 'keyboard';
export const isReference = (
    slug: DeveloperSlug,
): slug is 'patterns' | 'reference' | 'git-reference' =>
    ['patterns', 'reference', 'git-reference'].includes(slug);
export const isRequestSnippet = (slug: string): slug is 'generate' | 'fetch' | 'axios' | 'httpie' =>
    ['generate', 'fetch', 'axios', 'httpie'].includes(slug);
