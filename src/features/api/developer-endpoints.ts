import { z } from 'zod';
import {
    runDeveloper,
    type DeveloperOptions,
    type DeveloperResult,
} from '@/features/developer/engine';
import {
    DEVELOPER_SPECS,
    developerTask,
    fieldsFor,
    isDeviceTool,
    isRequestSnippet,
    type DeveloperSlug,
    type DeveloperSpec,
} from '@/features/developer/specs';
import { guarded, readyRegex } from './code-endpoints';
import type { Endpoint } from './endpoint';
import { carrying, dataOf } from './generators-endpoints';

const json = (value: unknown) => JSON.stringify(value, null, 2);
const examples: Record<Exclude<DeveloperSlug, 'browser' | 'keyboard'>, string> = {
    patterns: json([
        {
            label: 'Email address',
            value: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
            detail: 'Basic email shape',
        },
    ]),
    split: json(['red', 'blue']),
    extract: json(['42']),
    'hex-encode': '41 C3 A9',
    'hex-decode': 'Aé',
    binary: '01000001',
    ascii: '65',
    octal: '101',
    'unicode-escape': '\\u0041',
    'code-points': 'U+0041',
    base32: 'MZXW6===',
    rot13: 'Nop',
    morse: '... --- ...',
    parse: json({
        protocol: 'https:',
        origin: 'https://example.com',
        host: 'example.com',
        hostname: 'example.com',
        port: '',
        path: '/a',
        query: '',
        fragment: '',
        parameters: [],
    }),
    'clean-utm': 'https://example.com/',
    'query-build': '?q=hello+world',
    'query-parse': json([
        { name: 'q', value: '1' },
        { name: 'q', value: '2' },
    ]),
    generate: "curl \\\n  'https://example.com/'",
    fetch: "const response = await fetch('https://example.com/', {\n  method: 'GET',\n});\nconst text = await response.text();",
    axios: "import axios from 'axios';\n\nconst { data } = await axios({\n  method: 'get',\n  url: 'https://example.com/',\n});",
    httpie: "http \\\n  GET \\\n  'https://example.com/'",
    reference: json([
        {
            label: 'Content-Type',
            value: 'Media type of a request or response body.',
            detail: 'Request and response',
        },
        {
            label: 'X-Content-Type-Options',
            value: 'Prevents MIME sniffing for scripts and styles when set to nosniff.',
            detail: 'Response',
        },
    ]),
    'git-reference': json([
        {
            label: 'git status',
            value: 'Show staged, unstaged and untracked changes.',
            detail: 'Inspect',
        },
    ]),
    'conventional-commit': 'feat: Update the documentation',
    'github-url': json({
        owner: 'octocat',
        repository: 'Hello-World',
        ref: '',
        path: '',
        view: 'repository',
        repositoryUrl: 'https://github.com/octocat/Hello-World',
        cloneHttps: 'https://github.com/octocat/Hello-World.git',
        cloneSsh: 'git@github.com:octocat/Hello-World.git',
        archive: 'https://github.com/octocat/Hello-World/archive/HEAD.zip',
        raw: '',
    }),
    insert: 'INSERT INTO "items" ("id", "name") VALUES\n  (1, \'Ada\');',
    'in-clause': "IN ('apple', 'pear')",
    'mock-json': json([{ id: 1 }, { id: 1 }, { id: 1 }]),
    'split-subnet': '192.0.2.0/26\n192.0.2.64/26\n192.0.2.128/26\n192.0.2.192/26',
    'range-to-cidr': '192.0.2.0/30',
    convert: json({
        address: '192.0.2.1',
        integer: '3221225985',
        hex: '0xc0000201',
        binary: '11000000000000000000001000000001',
        mapped: '::ffff:192.0.2.1',
        expanded: '0000:0000:0000:0000:0000:ffff:c000:0201',
    }),
};
const formatFor = (slug: DeveloperSlug): DeveloperResult['format'] => {
    if (
        [
            'patterns',
            'split',
            'extract',
            'parse',
            'query-parse',
            'reference',
            'git-reference',
            'github-url',
            'mock-json',
            'convert',
        ].includes(slug)
    )
        return 'json';
    if (slug === 'insert' || slug === 'in-clause') return 'sql';
    if (slug === 'fetch' || slug === 'axios') return 'js';
    if (slug === 'generate' || slug === 'httpie') return 'sh';
    return 'txt';
};
export const developerEndpoints = (tool: DeveloperSpec[0]): Endpoint[] =>
    DEVELOPER_SPECS.flatMap(([owner, slug, summary, description, input]) => {
        if (owner !== tool || isDeviceTool(slug)) return [];
        const regex = slug === 'split' || slug === 'extract';
        const format = formatFor(slug);
        const mime =
            format === 'json'
                ? 'application/json'
                : format === 'sql'
                  ? 'application/sql'
                  : 'text/plain';
        return [
            {
                slug,
                task: developerTask(slug),
                summary,
                description,
                input: 'text',
                optionalInput:
                    slug === 'patterns' || slug === 'reference' || slug === 'git-reference',
                maxInput: 100000,
                output:
                    format === 'js'
                        ? 'javascript'
                        : format === 'json' || format === 'sql'
                          ? format
                          : 'text',
                secretReply: isRequestSnippet(slug),
                options: z.strictObject(
                    Object.fromEntries(
                        fieldsFor(slug).map((field) => {
                            const input =
                                field.kind === 'number'
                                    ? z
                                          .number()
                                          .int()
                                          .min(field.min)
                                          .max(field.max)
                                          .default(field.initial)
                                    : field.kind === 'choice'
                                      ? z.enum(field.choices).default(field.initial)
                                      : z
                                            .string()
                                            .max(field.max ?? 120)
                                            .default(field.initial);
                            return [field.key, input.describe(field.label)];
                        }),
                    ),
                ),
                ...(regex && { ready: readyRegex }),
                run: (options, text) => {
                    const done = (result: DeveloperResult) =>
                        carrying(
                            result.output,
                            slug + '.' + result.format,
                            { output: result.output },
                            mime,
                        );
                    const o = options as DeveloperOptions;
                    return regex
                        ? guarded('developer', slug, text, o).then(done)
                        : done(runDeveloper(slug, text, o));
                },
                shape: (result) => dataOf<{ output: string }>(result),
                example: {
                    body: { input },
                    result: { output: examples[slug as keyof typeof examples] },
                },
            } satisfies Endpoint,
        ];
    });
