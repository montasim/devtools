import { z } from 'zod';

import TEMPLATES from '@/data/gitignore-templates.json' with { type: 'json' };
import { SHELLS, snippet } from '@/lib/http-snippet';
import { mockRows, MOCK_FIELDS } from '@/lib/mock-data';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { typedHeaders } from '@/tools/dev/request';
import { writeCsv, writeInserts, type SqlCell } from '@/tools/dev/sql-data';
import { readUrl } from '@/tools/dev/url';

type BuilderSetup<Shape extends z.ZodRawShape> = {
    id: string;
    description: string;
    options: Shape;
    run: (options: z.infer<z.ZodObject<Shape>>) => string;
    summary: (result: string, options: z.infer<z.ZodObject<Shape>>) => string[];
    downloads?: string[];
    api: [string, string];
    examples: [Partial<z.infer<z.ZodObject<Shape>>>, string][];
};

function builder<Shape extends z.ZodRawShape>(setup: BuilderSetup<Shape>) {
    return defineTool<z.ZodObject<Shape>, unknown, string>({
        id: setup.id,
        description: setup.description,
        input: 'none',
        output: 'text',
        options: z.object(setup.options),
        run: (_input, options) => setup.run(options),
        summary: (result, options) => setup.summary(result, options),
        downloads: setup.downloads ?? ['Text'],
        emailText: (result) => result,
        effects: 'none',
        runsIn: 'page',
        api: { group: setup.api[0], slug: setup.api[1] },
        examples: setup.examples.map(([options, result]) => ({ input: null, options, result })),
    });
}

const field = (about: string) => z.string().default('').describe(about);

const needed = (value: string, title: string, detail: string) => {
    if (!value.trim()) throw new ToolError(title, detail);
    return value.trim();
};

const encoded = (text: string) => encodeURIComponent(text.replace(/\p{Cs}/gu, '\ufffd'));

function withQuery(source: string, pairs: [string, string][], plus: boolean) {
    const [before = '', ...after] = source.split('#');
    const query = pairs
        .map(([name, value]) => `${encoded(name)}=${encoded(value)}`)
        .join('&')
        .replace(/%20/g, plus ? '+' : '%20');
    const joint = !query ? '' : before.includes('?') ? (/[?&]$/.test(before) ? '' : '&') : '?';
    return `${before}${joint}${query}${after.length ? `#${after.join('#')}` : ''}`;
}

const pairsOf = (text: string) =>
    text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line): [string, string] => {
            const at = line.indexOf('=');
            return at < 0 ? [line, ''] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
        });

export const queryStringBuilder = builder({
    id: 'query-string-builder',
    description: 'Build an encoded query string, or a whole URL, from name=value lines.',
    options: {
        base: field('The URL to add the parameters to; leave empty for the query alone'),
        params: field('One name=value on each line; names can repeat'),
        plus: z.boolean().default(false).describe('Write spaces as + instead of %20'),
    },
    run: ({ base, params, plus }) => {
        const pairs = pairsOf(
            needed(params, 'Add a parameter', 'Type name=value in Parameters, one on each line.'),
        );
        if (base.trim()) readUrl(base);
        return withQuery(base.trim(), pairs, plus);
    },
    summary: (result, { params }) => [
        countOf(pairsOf(params).length, 'parameter'),
        countOf(result.length, 'character'),
    ],
    api: ['url-encoder', 'query-build'],
    examples: [
        [{ params: 'q=red shoes\ntag=a\ntag=b&c' }, '?q=red%20shoes&tag=a&tag=b%26c'],
        [
            { base: 'https://a.io/s?x=1#top', params: 'q=a b', plus: true },
            'https://a.io/s?x=1&q=a+b#top',
        ],
    ],
});

const UTM = [
    ['utm_source', 'source'],
    ['utm_medium', 'medium'],
    ['utm_campaign', 'campaign'],
    ['utm_id', 'id'],
    ['utm_term', 'term'],
    ['utm_content', 'content'],
] as const;

export const utmLinkBuilder = builder({
    id: 'utm-link-builder',
    description: 'Add UTM campaign parameters to a link, replacing any it already has.',
    options: {
        url: field('The page the link opens'),
        source: field('Where the click comes from, such as newsletter'),
        medium: field('The kind of channel, such as email'),
        campaign: field('The campaign name'),
        id: field('The campaign ID'),
        term: field('The paid keyword'),
        content: field('Which link or version it was'),
    },
    run: (options) => {
        const url = needed(options.url, 'Add the page’s address', 'Type it in Website URL.');
        readUrl(url);
        needed(options.source, 'Add a source', 'Analytics ignores a campaign without utm_source.');
        const pairs = UTM.flatMap(([name, key]): [string, string][] =>
            options[key].trim() ? [[name, options[key].trim()]] : [],
        );
        const [before = '', ...after] = url.split('#');
        const [start = '', query] = before.split(/\?(.*)/s);
        const kept = (query ?? '')
            .split('&')
            .filter((pair) => pair && !pairs.some(([name]) => pair.split('=')[0] === name));
        const base = `${/^[a-z][a-z0-9+.-]*:\/\//i.test(start) ? '' : 'https://'}${start}`;
        return withQuery(
            `${base}${kept.length ? `?${kept.join('&')}` : ''}${after.length ? `#${after.join('#')}` : ''}`,
            pairs,
            false,
        );
    },
    summary: (_result, options) => [
        `${countOf(UTM.filter(([, key]) => options[key].trim()).length, 'UTM parameter')}`,
        ...(options.medium.trim() && options.campaign.trim()
            ? []
            : ['Add a medium and campaign for full reports']),
        ...(UTM.some(([, key]) => /[A-Z]/.test(options[key]))
            ? ['Capitals count as different values']
            : []),
    ],
    api: ['url-encoder', 'utm-build'],
    examples: [
        [
            {
                url: 'https://example.com/?a=1#top',
                source: 'news',
                medium: 'email',
                campaign: 'spring sale',
            },
            'https://example.com/?a=1&utm_source=news&utm_medium=email&utm_campaign=spring%20sale#top',
        ],
    ],
});

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;

const REQUEST = {
    url: field('The address to call'),
    method: z.enum(METHODS).default('GET').describe('The HTTP method'),
    headers: field('One “Name: value” on each line'),
    body: field('The request body, sent as typed'),
};
const CURL = {
    shell: z
        .enum(SHELLS)
        .default('bash')
        .describe('Where the command will run; each shell quotes text its own way'),
    redirects: z.boolean().default(false).describe('Follow redirects to the final address'),
    limit: z
        .number()
        .int()
        .min(0)
        .max(3600)
        .default(0)
        .describe('Give up after this many seconds; 0 waits as long as it takes'),
};

const requestTool = (
    id: string,
    language: string,
    name: string,
    slug: string,
    example: [Record<string, string>, string],
    extra: z.ZodRawShape = {},
) =>
    builder({
        id,
        description: `Write ${name} from a method, URL, headers and body, with every value quoted safely.`,
        options: { ...REQUEST, ...extra } as typeof REQUEST,
        run: ({ url, method, headers, body, ...rest }) => {
            const address = needed(url, 'Add a URL', 'Type the address to call in URL.');
            readUrl(address);
            const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `https://${address}`;
            const list = typedHeaders(headers);
            const typed = list.some(([key]) => key.toLowerCase() === 'content-type');
            const json = /^\s*[[{]/.test(body) && isJson(body);
            const sent = body.trim() && !['GET', 'HEAD'].includes(method);
            return snippet(
                language,
                {
                    method,
                    url: full,
                    headers:
                        sent && json && !typed
                            ? [...list, ['Content-Type', 'application/json']]
                            : list,
                    body,
                },
                z.object(CURL).parse(rest),
            ).join('\n');
        },
        summary: (_result, { method, headers, body }) => [
            method,
            countOf(typedHeaders(headers).length, 'header'),
            ...(body.trim()
                ? [
                      ['GET', 'HEAD'].includes(method)
                          ? `${method} doesn’t send a body, so it is left out`
                          : 'With a body',
                  ]
                : []),
        ],
        api: ['curl', slug],
        examples: [example as never],
    });

function isJson(text: string) {
    try {
        JSON.parse(text);
        return true;
    } catch {
        return false;
    }
}

export const requestTools = [
    requestTool(
        'curl-generator',
        'curl',
        'a cURL command',
        'generate',
        [
            { url: 'https://example.com/a?b=1&c=2', headers: "X-Name: O'Brien" },
            "curl -X GET 'https://example.com/a?b=1&c=2' \\\n  -H 'X-Name: O'\\''Brien'",
        ],
        CURL,
    ),
    requestTool('fetch-code-generator', 'fetch', 'JavaScript fetch code', 'fetch', [
        { url: 'https://example.com/' },
        "const res = await fetch('https://example.com/', {\n    method: 'GET',\n});\nif (!res.ok) throw new Error('HTTP ' + res.status);\nconst data = await res.json();",
    ]),
    requestTool('axios-code-generator', 'axios', 'Axios code', 'axios', [
        { url: 'https://example.com/' },
        "import axios from 'axios';\n\nconst { data } = await axios({\n    method: 'get',\n    url: 'https://example.com/',\n});",
    ]),
    requestTool('httpie-command-generator', 'httpie', 'an HTTPie command', 'httpie', [
        { url: 'https://example.com/', headers: 'Accept: text/html' },
        "http GET https://example.com/ \\\n  'Accept:text/html'",
    ]),
];

const RULES = TEMPLATES as Record<string, string[]>;
const templateOf = (name: string) => {
    const plain = (text: string) =>
        text
            .toLowerCase()
            .replace(/\.js$|[^a-z]/g, '')
            .replace(/^node(js)?$/, 'node');
    return Object.keys(RULES).find((key) => plain(key) === plain(name));
};

export const gitignoreGenerator = builder({
    id: 'gitignore-generator',
    description: `Make a .gitignore from templates (${Object.keys(RULES).join(', ')}) and your own rules.`,
    options: {
        templates: z
            .preprocess(
                (value) =>
                    typeof value === 'string'
                        ? value.split(/[,\n]/).flatMap((name) => name.trim() || [])
                        : value,
                z.array(z.string()),
            )
            .default([])
            .describe(`Templates to include: ${Object.keys(RULES).join(', ')}`),
        custom: field('Your own rules, one on each line'),
    },
    run: ({ templates, custom }) => {
        const unknown = templates.filter((name) => !templateOf(name));
        if (unknown.length)
            throw new ToolError(
                `No template for ${unknown.join(', ')}`,
                `Pick from ${Object.keys(RULES).join(', ')}.`,
            );
        const names = [...new Set(templates.map((name) => templateOf(name) ?? ''))];
        if (!names.length && !custom.trim())
            throw new ToolError(
                'Pick a template',
                'Choose the languages, tools and systems you use.',
            );
        const seen = new Set<string>();
        const parts = names.map((name) => {
            const rules = (RULES[name] ?? []).filter(
                (rule) => rule.startsWith('!') || !seen.has(rule),
            );
            rules.forEach((rule) => seen.add(rule));
            return [`# ${name}`, ...rules].join('\n');
        });
        if (custom.trim()) parts.push(`# Own rules\n${custom.trim()}`);
        return parts.join('\n\n');
    },
    summary: (result, { templates }) => [
        countOf(new Set(templates.map(templateOf)).size, 'template'),
        countOf(result.split('\n').filter((line) => line && !line.startsWith('#')).length, 'rule'),
    ],
    api: ['project-files', 'gitignore'],
    examples: [
        [
            { templates: ['Rust'], custom: '/secret' },
            '# Rust\n/target/\n**/*.rs.bk\n*.pdb\n\n# Own rules\n/secret',
        ],
    ],
});

const COMMITS = [
    'feat',
    'fix',
    'docs',
    'style',
    'refactor',
    'perf',
    'test',
    'build',
    'ci',
    'chore',
    'revert',
] as const;

export const conventionalCommit = builder({
    id: 'conventional-commit',
    description: 'Write a commit message in the Conventional Commits format from its parts.',
    options: {
        type: z.enum(COMMITS).default('feat').describe('The kind of change'),
        scope: field('The part of the project it touches'),
        description: field('What changed, in a few words'),
        body: field('Why, in full sentences'),
        breaking: field('What breaks for people who use it'),
        footer: field('Footers such as Refs: #12, one on each line'),
    },
    run: (options) => {
        const scope = options.scope.trim();
        const breaking = options.breaking.trim().replace(/\n\s*\n/g, '\n');
        const about = needed(
            options.description,
            'Describe the change',
            'Type a few words in Description, such as: add passkey sign-in.',
        ).replace(/\s+/g, ' ');
        if (/[()\n]/.test(scope))
            throw new ToolError('Check the scope', 'A scope is one name without brackets.');
        const last = [breaking && `BREAKING CHANGE: ${breaking}`, options.footer.trim()].filter(
            Boolean,
        );
        return [
            `${options.type}${scope && `(${scope})`}${breaking && '!'}: ${about}`,
            options.body.trim(),
            last.join('\n'),
        ]
            .filter(Boolean)
            .join('\n\n');
    },
    summary: (result) => {
        const size = [...(result.split('\n')[0] ?? '')].length;
        return [
            `First line ${countOf(size, 'character')}`,
            ...(size > 72 ? ['Over 72: shorten it'] : []),
        ];
    },
    api: ['project-files', 'conventional-commit'],
    examples: [
        [
            {
                type: 'fix',
                scope: 'api',
                description: 'reject empty names',
                breaking: 'name is required',
                footer: 'Refs: #12',
            },
            'fix(api)!: reject empty names\n\nBREAKING CHANGE: name is required\nRefs: #12',
        ],
    ],
});

const slugOf = (text: string) =>
    text
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .normalize('NFC')
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '');

export const gitBranchName = builder({
    id: 'git-branch-name-generator',
    description: 'Turn a title and ticket into a valid git branch name.',
    options: {
        type: z
            .enum([
                'none',
                'feature',
                'fix',
                'bugfix',
                'hotfix',
                'release',
                'experiment',
                'refactor',
                'docs',
                'test',
                'chore',
                'perf',
                'style',
                'ci',
            ])
            .default('feature')
            .describe('The prefix before the slash'),
        'ticket-id': field('A ticket such as PROJ-482'),
        title: field('What the branch is for'),
        max: z.number().int().min(20).max(200).default(80).describe('Longest name to make'),
    },
    run: (options) => {
        const ticket = options['ticket-id']
            .trim()
            .replace(/[^\p{L}\p{N}_-]+/gu, '-')
            .replace(/^-+|-+$/g, '');
        const name = [ticket, slugOf(options.title)].filter(Boolean).join('-');
        needed(name, 'Add a title', 'Type what the branch is for in Title.');
        const prefix = options.type === 'none' ? '' : `${options.type}/`;
        const room = options.max - prefix.length;
        if (name.length <= room) return prefix + name;
        const cut = name.slice(0, room + 1);
        const word = cut.lastIndexOf('-');
        return prefix + (word > ticket.length ? cut.slice(0, word) : name.slice(0, room));
    },
    summary: (result, { title }) => [
        countOf(result.length, 'character'),
        ...(slugOf(title) && !result.endsWith(slugOf(title)) ? ['Shortened to fit'] : []),
    ],
    api: ['git-branch', 'name'],
    examples: [
        [
            { type: 'fix', 'ticket-id': 'A-1', title: 'Don’t crash on Café names!' },
            'fix/A-1-dont-crash-on-cafe-names',
        ],
    ],
});

const attribute = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const htmlHeadGenerator = builder({
    id: 'html-head-generator',
    description:
        'Write the tags of an HTML head: title, description, robots, canonical and social tags.',
    options: {
        title: field('The page title'),
        description: field('One or two sentences for search results'),
        robots: z
            .enum(['default', 'noindex', 'nofollow', 'noindex, nofollow'])
            .default('default')
            .describe('What search engines may do'),
        social: z.boolean().default(false).describe('Add Open Graph and Twitter card tags'),
        'canonical-url': field('The page’s main address'),
        'favicon-url': field('The icon’s address'),
        'social-image-url': field('The picture shown when the page is shared'),
        'social-image-alt-text': field('What that picture shows'),
    },
    run: (options) => {
        const title = attribute(
            needed(
                options.title,
                'Add a page title',
                'Every page needs one: type it in Page title.',
            ),
        );
        const about = attribute(options.description.trim());
        const canonical = attribute(options['canonical-url'].trim());
        const icon = attribute(options['favicon-url'].trim());
        const image = attribute(options['social-image-url'].trim());
        const alt = attribute(options['social-image-alt-text'].trim());
        const meta = (kind: 'name' | 'property', key: string, value: string) =>
            value ? [`<meta ${kind}="${key}" content="${value}" />`] : [];
        return [
            '<meta charset="utf-8" />',
            '<meta name="viewport" content="width=device-width, initial-scale=1" />',
            `<title>${title}</title>`,
            ...meta('name', 'description', about),
            ...meta('name', 'robots', options.robots === 'default' ? '' : options.robots),
            ...(canonical ? [`<link rel="canonical" href="${canonical}" />`] : []),
            ...(icon ? [`<link rel="icon" href="${icon}" />`] : []),
            ...(options.social
                ? [
                      ...meta('property', 'og:type', 'website'),
                      ...meta('property', 'og:title', title),
                      ...meta('property', 'og:description', about),
                      ...meta('property', 'og:url', canonical),
                      ...meta('property', 'og:image', image),
                      ...meta('property', 'og:image:alt', image ? alt : ''),
                      ...meta('name', 'twitter:card', image ? 'summary_large_image' : 'summary'),
                  ]
                : []),
        ].join('\n');
    },
    summary: (result, options) => {
        const title = [...options.title.trim()].length;
        const about = [...options.description.trim()].length;
        const relative = /^(?!https?:\/\/)/i.test(options['social-image-url'].trim());
        return [
            countOf(result.split('\n').length, 'tag'),
            `Title ${countOf(title, 'character')}${title > 60 ? ', may be cut in results' : ''}`,
            ...(about > 160 ? [`Description ${about} characters, may be cut`] : []),
            ...(options.social && options['social-image-url'].trim() && relative
                ? ['The social image needs a full https address']
                : []),
        ];
    },
    downloads: ['HTML'],
    api: ['html-head', 'generate'],
    examples: [
        [
            { title: 'Pens & paper', robots: 'noindex' },
            '<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n<title>Pens &amp; paper</title>\n<meta name="robots" content="noindex" />',
        ],
    ],
});

const fieldsOf = (text: string) =>
    text
        .split(/[\n,]/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const [name = '', type = name] = line.split(':').map((part) => part.trim());
            const known = MOCK_FIELDS.find((key) => key.toLowerCase() === type.toLowerCase());
            if (!known)
                throw new ToolError(
                    `No values for “${type}”`,
                    `Use one of ${MOCK_FIELDS.join(', ')}, as name: type.`,
                );
            return { name, type: known };
        });

export const mockJson = builder({
    id: 'mock-json-generator',
    description: `Made-up records with the fields you name, as JSON, CSV or SQL. Field types: ${MOCK_FIELDS.join(', ')}.`,
    options: {
        fields: z
            .string()
            .default('id\nfullName\nemail\nactive\nage')
            .describe('One field on each line, as a type or as name: type'),
        count: z.number().int().min(1).max(10_000).default(3).describe('How many records to make'),
        nulls: z.number().int().min(0).max(100).default(0).describe('Percent of values left empty'),
        format: z
            .enum(['JSON', 'CSV', 'SQL'])
            .default('JSON')
            .describe('How the records are written'),
        seed: z
            .number()
            .int()
            .min(0)
            .max(2_147_483_647)
            .default(1)
            .describe('The same seed gives the same records'),
    },
    run: ({ fields, count, nulls, format, seed }) => {
        const wanted = fieldsOf(fields);
        if (!wanted.length)
            throw new ToolError(
                'Add a field',
                'Type one on each line, such as fullName or born: birthDate.',
            );
        const names = wanted.map(({ name }) => name);
        if (new Set(names).size < names.length)
            throw new ToolError(
                'Two fields share a name',
                'Give each field its own name, as name: type.',
            );
        const rows = mockRows(
            wanted.map(({ type }) => type),
            count,
            seed,
            nulls,
        );
        if (format === 'CSV') return writeCsv(names, rows as SqlCell[][]);
        if (format === 'SQL')
            return writeInserts(names, rows as SqlCell[][], {
                table: 'items',
                dialect: 'PostgreSQL',
                create: false,
                batch: 500,
            });
        return JSON.stringify(
            rows.map((row) => Object.fromEntries(names.map((name, index) => [name, row[index]]))),
            null,
            2,
        );
    },
    summary: (_result, { count, fields, format }) => [
        `${countOf(count, 'record')} of ${countOf(fieldsOf(fields).length, 'field')}`,
        format,
        'Made up, no real people',
    ],
    downloads: ['JSON', 'CSV', 'SQL'],
    api: ['ids', 'mock'],
    examples: [
        [{ fields: 'n: id', count: 2 }, '[\n  {\n    "n": 1\n  },\n  {\n    "n": 2\n  }\n]'],
    ],
});
