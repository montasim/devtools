import { z } from 'zod';

import mimeRows from '@/data/mime-types.json' with { type: 'json' };
import { defineTool } from '@/tools/define';
import {
    listOf,
    matchEntries,
    queryOption,
    referenceTool,
    refLines,
    refSummary,
    type RefEntry,
    type RefList,
} from '@/tools/dev-ref/reference';

const MIME_KINDS = ['application', 'audio', 'font', 'image', 'model', 'text', 'video'] as const;
const KINDS = [
    'all',
    'application',
    'audio',
    'font',
    'image',
    'message',
    'multipart',
    'text',
    'video',
] as const;

const SOURCES: Record<string, string> = {
    IANA: 'IANA (official)',
    APACHE: 'Apache list, not registered',
    NGINX: 'nginx list, not registered',
    MIME: 'mime-db, not registered',
};

const NONE = '—';
const kindOf = (type: string) => type.split('/')[0] ?? '';

export const MIME_ENTRIES: RefEntry[] = (mimeRows as [string, string, string][]).map(
    ([extensions, type, detail]) => ({
        value: extensions,
        name: type,
        detail,
        category: kindOf(type),
        facts: {
            Extensions: extensions === NONE ? 'None listed' : extensions,
            Kind: kindOf(type),
            Source: SOURCES[detail.split(' ')[0] ?? ''] ?? (detail.split(' · ')[0] || 'Unknown'),
        },
        example: [`Content-Type: ${type}`],
    }),
);

function findMime(entries: RefEntry[], query: string) {
    const asked = query.trim().toLowerCase();
    const extension = /(?:^|\.)([a-z0-9]+)$/.exec(asked)?.[1];
    const exact = extension
        ? entries.filter((entry) => entry.value.split(', ').includes(`.${extension}`))
        : [];
    if (exact.length && asked.includes('.')) return exact;
    return [...new Set([...exact, ...matchEntries(entries, query)])];
}

export const mimeTypeLookup = referenceTool({
    id: 'mime-type-lookup',
    description:
        'Find the MIME type of a file extension or file name, or the extensions of a MIME type, in the full list of known types.',
    noun: { one: 'type', many: 'types' },
    help: 'An extension (.webp), a file name (photo.webp) or a type (image/webp). Empty lists every type',
    categories: MIME_KINDS,
    entries: MIME_ENTRIES,
    find: findMime,
    api: { group: 'mime-types', slug: 'search' },
    examples: [
        {
            input: null,
            options: { query: 'photo.webp' },
            result: {
                count: 1,
                total: 2472,
                entries: [
                    {
                        value: '.webp',
                        name: 'image/webp',
                        detail: 'IANA registry · .webp',
                        category: 'image',
                        facts: {
                            Extensions: '.webp',
                            Kind: 'image',
                            Source: 'IANA (official)',
                        },
                        example: ['Content-Type: image/webp'],
                    },
                ],
            },
        },
    ],
});

type Row = [
    group: string,
    type: string,
    detail: string,
    note?: 'common' | 'unregistered' | 'common, unregistered',
    example?: string[],
];

const ROWS: Row[] = [
    ['API', 'application/json', 'JSON request and response bodies', 'common', ['{"name": "Ada"}']],
    [
        'Form',
        'application/x-www-form-urlencoded',
        'Plain HTML form posts',
        'common',
        ['name=Ada&city=London'],
    ],
    [
        'Form',
        'multipart/form-data',
        'Forms with file uploads',
        'common',
        [
            '--x1',
            'Content-Disposition: form-data; name="file"; filename="a.png"',
            'Content-Type: image/png',
            '',
            '…',
            '--x1--',
        ],
    ],
    ['Text', 'text/html', 'Web pages', 'common'],
    ['Text', 'text/plain', 'Plain text', 'common'],
    ['Text', 'text/css', 'Style sheets', 'common'],
    ['Text', 'text/javascript', 'JavaScript files and modules', 'common'],
    ['Text', 'text/csv', 'Tables with comma-separated values', 'common'],
    ['Text', 'text/markdown', 'Markdown documents'],
    ['Text', 'text/xml', 'XML meant to be read by people'],
    ['Text', 'text/calendar', 'iCalendar events'],
    ['Text', 'text/vcard', 'Contact cards'],
    ['Text', 'text/vtt', 'Video subtitles'],
    [
        'Stream',
        'text/event-stream',
        'Server-sent events',
        'common, unregistered',
        ['event: price', 'data: {"value": 42}', ''],
    ],
    [
        'Stream',
        'application/x-ndjson',
        'One JSON value on each line',
        'unregistered',
        ['{"id":1}', '{"id":2}'],
    ],
    ['Stream', 'application/json-seq', 'JSON values split by a record separator'],
    [
        'API',
        'application/problem+json',
        'Error details of an HTTP API',
        undefined,
        ['{"title": "Out of stock", "status": 409}'],
    ],
    ['API', 'application/ld+json', 'Linked data and search engine metadata'],
    ['API', 'application/vnd.api+json', 'JSON:API documents'],
    [
        'API',
        'application/merge-patch+json',
        'PATCH: only the fields that change',
        undefined,
        ['{"phone": null, "city": "Oslo"}'],
    ],
    [
        'API',
        'application/json-patch+json',
        'PATCH: a list of operations',
        undefined,
        ['[{"op": "replace", "path": "/city", "value": "Oslo"}]'],
    ],
    ['API', 'application/graphql-response+json', 'GraphQL replies', 'unregistered'],
    ['API', 'application/geo+json', 'Shapes and places on a map'],
    ['API', 'application/openapi+json', 'OpenAPI descriptions in JSON', 'unregistered'],
    ['API', 'application/xml', 'XML for programs', 'common'],
    ['API', 'application/soap+xml', 'SOAP messages'],
    ['API', 'application/yaml', 'YAML documents'],
    ['API', 'application/cbor', 'Compact binary JSON-like data'],
    ['API', 'application/protobuf', 'Protocol Buffers messages'],
    ['API', 'application/grpc', 'gRPC calls over HTTP/2', 'unregistered'],
    ['API', 'application/jwt', 'A JSON Web Token as the whole body'],
    ['API', 'application/csp-report', 'Content Security Policy reports', 'unregistered'],
    ['API', 'application/reports+json', 'Browser reports from the Reporting API', 'unregistered'],
    ['Feed', 'application/rss+xml', 'RSS feeds', 'unregistered'],
    ['Feed', 'application/atom+xml', 'Atom feeds'],
    ['Web', 'application/manifest+json', 'Web app manifests'],
    ['Web', 'application/wasm', 'WebAssembly modules'],
    ['File', 'application/octet-stream', 'Unknown binary; download it', 'common'],
    ['File', 'application/pdf', 'PDF documents', 'common'],
    ['File', 'application/zip', 'ZIP archives', 'common'],
    ['File', 'application/gzip', 'Gzip files'],
    ['File', 'application/epub+zip', 'E-books'],
    [
        'File',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Word files (.docx)',
    ],
    [
        'File',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Excel files (.xlsx)',
    ],
    [
        'File',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'PowerPoint files (.pptx)',
    ],
    ['Image', 'image/png', 'PNG images', 'common'],
    ['Image', 'image/jpeg', 'JPEG photos', 'common'],
    ['Image', 'image/webp', 'WebP images', 'common'],
    ['Image', 'image/svg+xml', 'SVG drawings', 'common'],
    ['Image', 'image/avif', 'AVIF images'],
    ['Image', 'image/gif', 'GIF images and animations', 'common'],
    ['Image', 'image/vnd.microsoft.icon', 'Favicons (.ico)'],
    ['Audio', 'audio/mpeg', 'MP3 audio', 'common'],
    ['Audio', 'audio/mp4', 'M4A audio'],
    ['Audio', 'audio/ogg', 'Ogg Vorbis and Opus audio'],
    ['Audio', 'audio/wav', 'WAV audio', 'unregistered'],
    ['Audio', 'audio/flac', 'FLAC audio'],
    ['Video', 'video/mp4', 'MP4 video', 'common'],
    ['Video', 'video/webm', 'WebM video', 'unregistered'],
    ['Video', 'video/mp2t', 'Video parts for HLS streaming'],
    ['Stream', 'application/vnd.apple.mpegurl', 'HLS playlists (.m3u8)'],
    ['Stream', 'application/dash+xml', 'DASH playlists (.mpd)'],
    ['Font', 'font/woff2', 'Web fonts', 'common'],
    ['Font', 'font/woff', 'Older web fonts'],
    ['Font', 'font/ttf', 'TrueType fonts'],
    ['Font', 'font/otf', 'OpenType fonts'],
    ['Mail', 'message/rfc822', 'A whole email message'],
    ['Mail', 'message/partial', 'One part of a long email'],
    ['Mail', 'multipart/mixed', 'An email with attachments'],
    ['Mail', 'multipart/alternative', 'The same email as text and as HTML'],
    ['Mail', 'multipart/related', 'An HTML email with its pictures'],
    ['Range', 'multipart/byteranges', 'Several parts of one file; sent with 206'],
    ['API', 'message/http', 'A request or response as text; the reply to TRACE'],
];

const COMMON = new Set(ROWS.filter((row) => row[3]?.includes('common')).map((row) => row[1]));
const EXTENSIONS = new Map(MIME_ENTRIES.map((entry) => [entry.name, entry.value]));

const paramsOf = (type: string) =>
    type.startsWith('multipart/')
        ? '; boundary=x1'
        : [
                'text/html',
                'text/plain',
                'text/css',
                'text/javascript',
                'text/csv',
                'text/markdown',
                'text/xml',
            ].includes(type)
          ? '; charset=utf-8'
          : '';

export const CONTENT_ENTRIES: RefEntry[] = ROWS.map(([group, type, detail, note = '', example]) => {
    const extensions = EXTENSIONS.get(type);
    const params = paramsOf(type);
    return {
        value: group,
        name: type,
        detail,
        category: kindOf(type),
        facts: {
            Kind: kindOf(type),
            Parameter: params.includes('boundary')
                ? 'boundary (required)'
                : params
                  ? 'charset'
                  : 'None needed',
            Extensions: extensions && extensions !== NONE ? extensions : 'None',
            IANA: note.includes('unregistered') ? 'Not registered' : 'Registered',
        },
        example: [`Content-Type: ${type}${params}`, ...(example ? ['', ...example] : [])],
    };
});

const options = z.object({
    query: queryOption('A type (json) or what it is for (file uploads). Empty lists every type'),
    category: z
        .enum(KINDS)
        .default('all')
        .describe(`Only this kind: ${KINDS.join(', ')}`),
    commonOnly: z.boolean().default(false).describe('Only the types most sites and APIs use'),
});

const NOUN = { one: 'content type', many: 'content types' };

export const contentTypes = defineTool<typeof options, null, RefList>({
    id: 'content-types',
    description:
        'Which Content-Type header to send: for forms, file uploads, JSON APIs, streams, downloads, images and email, with an example body.',
    input: 'none',
    output: 'json',
    options,
    run: (_, { query, category, commonOnly }) => {
        const pool = CONTENT_ENTRIES.filter(
            (entry) =>
                (category === 'all' || entry.category === category) &&
                (!commonOnly || COMMON.has(entry.name)),
        );
        return listOf(matchEntries(pool, query), CONTENT_ENTRIES.length);
    },
    summary: (list) => refSummary(list, NOUN),
    downloads: ['CSV', 'JSON'],
    emailText: (list) => refLines(list, NOUN),
    effects: 'none',
    runsIn: 'page',
    api: { group: 'content-types', slug: 'search' },
    examples: [
        {
            input: null,
            options: { query: 'form posts' },
            result: {
                count: 1,
                total: 73,
                entries: [
                    {
                        value: 'Form',
                        name: 'application/x-www-form-urlencoded',
                        detail: 'Plain HTML form posts',
                        category: 'application',
                        facts: {
                            Kind: 'application',
                            Parameter: 'None needed',
                            Extensions: 'None',
                            IANA: 'Registered',
                        },
                        example: [
                            'Content-Type: application/x-www-form-urlencoded',
                            '',
                            'name=Ada&city=London',
                        ],
                    },
                ],
            },
        },
    ],
});

console.assert(
    findMime(MIME_ENTRIES, 'report.docx').length === 1 &&
        findMime(MIME_ENTRIES, 'png')[0]?.name === 'image/png' &&
        findMime(MIME_ENTRIES, 'image/webp')[0]?.value === '.webp',
    'types are found by file name, extension and type',
);
