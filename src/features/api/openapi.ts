import { z } from 'zod';

import { TOOLS, type ToolId } from '@/features/json/tasks/registry';

import { type Endpoint, inputAbout, MAX_INPUT } from './endpoint';
import { API_ENDPOINTS } from './endpoints';

const errorSchema = {
    type: 'object',
    properties: {
        error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
                code: { type: 'string', example: 'invalid_input' },
                message: { type: 'string' },
                field: { type: 'string', description: 'Which input the problem is in' },
                line: { type: 'integer' },
                col: { type: 'integer' },
                hint: { type: 'string', description: 'How to fix it' },
            },
        },
    },
};
const errorResponse = (description: string) => ({
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const TAG: Partial<Record<ToolId, string>> = {
    json: 'The JSON tool: format, convert, validate, compare and inspect JSON',
    xml: 'The XML tool: format, minify, validate, compare and convert XML',
    yaml: 'The YAML tool: format, validate, compare and convert YAML',
    csv: 'The CSV tool: read, format, validate, compare and convert CSV',
    sql: 'The SQL tool: format, minify, compare, escape and unescape SQL',
    markdown: 'The Markdown tool: render and compare Markdown',
    sample: 'Sample data: fake records and ready-made samples',
    base64: 'Base64: encode and decode text, and read what a Base64 file holds',
    'url-encode': 'URL: percent-encode and decode text',
    'html-entity': 'HTML entities: escape text for HTML and read entities back',
    unicode: 'Unicode: find characters and inspect text, with their codes',
    emoji: 'Emoji: find emoji by name or keyword',
    'fancy-text': 'Fancy text: Unicode styles, decoding and the characters',
    'leet-text': 'Leet text: leet levels, decoding and the characters',
    'text-art': 'Text art: big-letter styles, decoding and the styles',
    hash: 'Hash: MD5, SHA and HMAC digests',
    password:
        'Password: generate, check strength and leaks, hash and verify (bcrypt, Argon2), common passwords',
    passphrase: 'Passphrase: memorable word passwords and the word list',
    'rsa-key': 'RSA keys: new key pairs',
    'cert-decoder': 'Certificate decoder: read PEM certificates',
    ids: 'UUID & IDs: new UUIDs, ULIDs and Nano IDs, and checking one',
    'qr-code': 'QR code: SVG or PNG codes for links and text',
    'git-branch': 'Git branch name: a branch name and its commands from a ticket title',
    cron: 'Cron builder: explain, build and preset cron expressions',
    'url-shortener': 'URL shortener: short links, their clicks, and revoking them',
    share: 'Share: text as a read-only link with an expiry and a password, its views, and revoking it',
    'api-builder': 'API builder: send HTTP requests from the server and read the response',
    curl: 'cURL converter: a cURL command as code, or run it',
    webhook: 'Webhook inbox: an address that records requests, and what it caught',
    cors: 'CORS checker: whether a page on your origin could read an address',
    dns: 'DNS lookup: a domain’s records and what they say',
    ip: 'IP tools: what an address is, and a subnet’s range',
    'http-headers': 'HTTP headers: raw headers explained, with security checks',
    'user-agent': 'User agent: browser, system and device from a user agent, and samples',
    rss: 'RSS: read a feed, from its XML or its address',
    regex: 'Regex tester: matches with their groups, replacements, and escaping',
    css: 'CSS: format, minify and compare stylesheets',
    javascript: 'JavaScript: format, minify, validate and compare scripts',
    html: 'HTML: format, minify, validate and compare',
    text: 'Text tools: change case, clean up, and compare texts',
    timestamp: 'Timestamp: a Unix time or a date in every format, and now',
    timezones: 'Timezones: the time in places you list, and countries with their zones',
    units: 'Units: data sizes, durations, and a time from one zone to another',
    'css-units': 'CSS units: a length in every CSS unit',
    'number-base': 'Number base: a number in binary, octal, decimal, hex and any base to 36',
    color: 'Color: HEX, RGB, HSL and OKLCH with contrast, and palettes',
    'http-status': 'HTTP status codes: search codes, phrases and meanings',
    'mime-types': 'MIME types: types and their file extensions',
    'content-types': 'Content types: what each is for, with its header',
    'ascii-table': 'ASCII table: the 256 characters and every way to write them',
    'temp-email': 'Temp email checker: disposable addresses and domains',
    'free-email': 'Free email checker: free-provider addresses and domains',
    'spam-words': 'Spam words: triggers in your copy, and the word list',
    semver: 'Semver: check versions against npm ranges, sort and bump them',
    'project-files': '.gitignore & license: merged .gitignore templates and LICENSE files',
    docker: 'Docker run ↔ Compose: docker run commands to compose.yaml, and back',
    binary: 'MessagePack, CBOR & Protobuf: binary data as JSON, and JSON as MessagePack or CBOR',
    chmod: 'chmod calculator: Unix file permissions between octal and rwx, explained',
    lorem: 'Lorem ipsum: placeholder paragraphs, sentences, words or list items',
    'html-head': 'HTML head generator: page metadata, canonical links, favicons and Open Graph',
    jwt: 'JWT: decode, verify and sign JSON Web Tokens',
    encrypt: 'Encrypt / decrypt: AES text encryption with a password or key, OpenSSL compatible',
    totp: 'TOTP / 2FA: authenticator codes from a secret, and new secrets with their otpauth:// address',
    jq: 'jq: run jq filters over JSON',
    toml: 'The TOML tool: format, validate, compare and convert TOML',
    env: 'The .env tool: check, format, compare and convert .env files',
    ssl: "SSL/TLS: check a host's certificate and TLS setup",
    whois: "WHOIS: a domain's registration over RDAP",
    og: "Link preview: a page's Open Graph and Twitter tags",
    robots: 'robots.txt & sitemap: test crawl rules and check sitemaps',
    graphql: 'GraphQL: format, minify and validate queries; call an endpoint',
};

/** An endpoint's MCP tool name: its OpenAPI operationId (json_format). */
export const mcpToolName = (tool: string, slug: string) => `${tool}_${slug}`.replace(/-/g, '_');

/** The JSON body an endpoint takes, as JSON Schema (OpenAPI and the MCP tools share it). */
/** The MCP server's tool list, as tools/list returns it and the MCP page downloads it. */
export const mcpToolDefinitions = () =>
    (Object.keys(API_ENDPOINTS) as ToolId[]).flatMap((tool) =>
        (API_ENDPOINTS[tool] ?? []).map((endpoint) => {
            const name = mcpToolName(tool, endpoint.slug);
            return {
                endpoint,
                definition: {
                    name,
                    title: `${TOOLS[tool].name}: ${endpoint.summary}`,
                    description: `${endpoint.summary}. ${endpoint.description}`,
                    inputSchema: requestSchema(endpoint),
                },
            };
        }),
    );

export function requestSchema(e: Endpoint) {
    const input =
        e.input === 'text'
            ? { type: 'string', description: inputAbout(e), maxLength: MAX_INPUT }
            : { description: inputAbout(e), maxLength: MAX_INPUT };
    const options = z.toJSONSchema(e.options, {
        io: 'input',
        unrepresentable: 'any',
    }) as Record<string, unknown>;
    delete options.$schema;
    return {
        type: 'object',
        required: e.input === 'none' ? [] : e.pair ? ['a', 'b'] : ['input'],
        properties: {
            ...(e.input === 'none'
                ? {}
                : e.pair
                  ? {
                        a: { ...input, description: `The original: ${inputAbout(e)}` },
                        b: {
                            ...input,
                            description: `The changed version: ${inputAbout(e)}`,
                        },
                    }
                  : { input }),
            ...(Object.keys((options.properties as object | undefined) ?? {}).length
                ? { options }
                : {}),
        },
    };
}

/** The OpenAPI 3.1 document for /api/v1, built from the endpoint list so it can't drift. */
export function openApiDocument(origin: string) {
    const paths: Record<string, object> = {};
    const tools = Object.keys(API_ENDPOINTS) as ToolId[];
    for (const tool of tools)
        for (const e of API_ENDPOINTS[tool] ?? []) {
            const body = requestSchema(e);
            const raws = ['1', ...Object.keys(e.raws ?? {})];
            paths[`/api/v1/tools/${tool}/${e.slug}`] = {
                post: {
                    operationId: `${tool}_${e.slug.replace(/-/g, '_')}`,
                    tags: [TOOLS[tool].name],
                    summary: e.summary,
                    description: e.description,
                    parameters: [
                        {
                            name: 'raw',
                            in: 'query',
                            required: false,
                            description: `Send the output itself instead of JSON (${raws.join(', ')})`,
                            schema: { type: 'string', enum: raws },
                        },
                    ],
                    requestBody: {
                        required: true,
                        content: { 'application/json': { schema: body, example: e.example.body } },
                    },
                    responses: {
                        200: {
                            description: 'Done',
                            content: {
                                'application/json': {
                                    schema: {
                                        type: 'object',
                                        properties: {
                                            task: { type: 'string', const: e.slug },
                                            result: { type: 'object' },
                                        },
                                    },
                                    example: { task: e.slug, result: e.example.result },
                                },
                            },
                        },
                        400: errorResponse('The request is missing something or has a bad option'),
                        401: errorResponse('No API key, or the key is unknown or revoked'),
                        413: errorResponse('The input or the body is too large'),
                        422: errorResponse('The input is not valid, or can’t be converted'),
                        429: errorResponse('Over the rate limit for this key'),
                    },
                },
            };
        }
    paths['/api/v1/keys'] = {
        post: {
            operationId: 'keys_request',
            tags: ['Keys'],
            security: [],
            summary: 'Ask for an API key',
            description:
                'Emails a one-time link that confirms the address and shows the new key once.',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['name', 'email'],
                            properties: {
                                name: { type: 'string', maxLength: 60 },
                                email: { type: 'string', format: 'email' },
                            },
                        },
                    },
                },
            },
            responses: {
                202: { description: 'The email is on its way' },
                400: errorResponse('Bad name or email'),
                429: errorResponse('Too many requests'),
            },
        },
    };
    paths['/api/v1/keys/current'] = {
        delete: {
            operationId: 'keys_revoke',
            tags: ['Keys'],
            summary: 'Revoke the key you send',
            responses: {
                200: { description: 'Revoked' },
                401: errorResponse('No key sent'),
                404: errorResponse('Unknown or already revoked'),
            },
        },
    };
    return {
        openapi: '3.1.0',
        info: {
            title: 'DevTools API',
            version: '1.0.0',
            description:
                'Everything the DevTools pages do, over REST. Send your key as "Authorization: Bearer dtk_…". Nothing you send is stored. 300 calls a minute per key.',
        },
        servers: [{ url: origin }],
        security: [{ bearer: [] }],
        tags: [
            ...tools.map((tool) => ({ name: TOOLS[tool].name, description: TAG[tool] })),
            { name: 'Keys', description: 'Get and revoke API keys' },
        ],
        paths,
        components: {
            securitySchemes: {
                bearer: { type: 'http', scheme: 'bearer', description: 'An API key (dtk_…)' },
            },
            schemas: { Error: errorSchema },
        },
    };
}
