import { z } from 'zod';

import type { TaskResult } from '@/features/json/tasks/run-task';

import { type Endpoint, type Ran } from './endpoint';

/**
 * The REST API of the references (/api/v1/tools/<tool>/<slug>): HTTP status codes, MIME types,
 * content types and the ASCII table. Each searches the page's own list the way its search box
 * does (src/features/utilities/reference.ts), loaded on first call so the API tab stays small.
 */

type Reference = typeof import('@/features/utilities/reference');
let ref: Reference | undefined;
const load = async () => {
    ref ??= await import('@/features/utilities/reference');
};
const lists = () => {
    if (!ref) throw new Error('The list is still loading; try again.');
    return ref;
};

const carrying = <T>(copy: string, filename: string, data: T) =>
    ({
        view: { kind: 'code', text: copy, language: 'text', wrap: true },
        copy,
        filename,
        mime: 'text/plain',
        data,
    }) as TaskResult & { data: T };
const listed =
    (noun: string) =>
    (r: Ran): object => {
        const items = (r.result as TaskResult & { data: object[] }).data;
        return { count: items.length, [noun]: items };
    };
/** The search box's two forms: lowercased for matching, and as typed. */
const search = (input: string) => {
    const raw = input.trim();
    return { raw, query: raw.toLowerCase() };
};
const category = <T extends string>(names: readonly T[]) =>
    z
        .enum(['all', ...names] as [string, ...string[]])
        .default('all')
        .describe(`Only this category: all, ${names.join(', ')}`);

// Category names, kept here so the schema needs no data (checked against the lists by check-api)
const STATUS_CLASSES = ['1xx', '2xx', '3xx', '4xx', '5xx'] as const;
const MIME_CLASSES = ['application', 'audio', 'font', 'image', 'model', 'text', 'video'] as const;
const CONTENT_CLASSES = [
    'application',
    'audio',
    'font',
    'image',
    'message',
    'multipart',
    'text',
    'video',
] as const;
const ASCII_CLASSES = ['control', 'printable', 'extended'] as const;

export const HTTP_STATUS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'search',
        task: 'http-status-ref',
        summary: 'Search',
        description:
            'HTTP status codes with their phrase, meaning and spec. Digits find codes starting so (4, 40, 404); words search phrases and meanings. Leave input out for every code.',
        input: 'text',
        inputAbout: 'A code or its start (404, 5) or words (“not found”)',
        optionalInput: true,
        options: z.object({ category: category(STATUS_CLASSES) }),
        ready: load,
        run: (o, input) => {
            const { STATUSES, statusMatches } = lists();
            const { query } = search(input);
            const found = STATUSES.filter(
                (s) =>
                    (!query || statusMatches(s, query)) &&
                    (o.category === 'all' || s.category === o.category),
            ).map((s) => ({
                code: s.code,
                phrase: s.phrase,
                category: s.category,
                description: s.description,
                ...(s.spec && { spec: s.spec }),
            }));
            return carrying(
                found.map((s) => `${s.code} ${s.phrase}\n${s.description}`).join('\n\n'),
                'http-status-codes.txt',
                found,
            );
        },
        shape: listed('codes'),
        example: {
            body: { input: '418' },
            result: {
                count: 1,
                codes: [
                    {
                        code: 418,
                        phrase: "I'm a Teapot",
                        category: '4xx',
                        description:
                            'The server refuses to brew coffee because it is, permanently, a teapot.',
                        spec: 'RFC 2324',
                    },
                ],
            },
        },
    },
];

export const MIME_TYPES_ENDPOINTS: Endpoint[] = [
    {
        slug: 'search',
        task: 'mime-ref',
        summary: 'Search',
        description:
            'MIME types and their file extensions. An extension (.webp or webp) finds its types; anything else searches the type names. Leave input out for every type.',
        input: 'text',
        inputAbout: 'An extension (.webp) or part of a type (image/png)',
        optionalInput: true,
        options: z.object({ category: category(MIME_CLASSES) }),
        ready: load,
        run: (o, input) => {
            const { MIMES, mimeMatches } = lists();
            const { query } = search(input);
            const found = MIMES.filter(
                (m) =>
                    (!query || mimeMatches(m, query)) &&
                    (o.category === 'all' || m.category === o.category),
            ).map((m) => ({ type: m.mimeType, extensions: m.extensions, category: m.category }));
            return carrying(
                found.map((m) => `${m.type}  ${m.extensions.join(' ')}`).join('\n'),
                'mime-types.txt',
                found,
            );
        },
        shape: listed('types'),
        example: {
            body: { input: '.webp' },
            result: {
                count: 1,
                types: [{ type: 'image/webp', extensions: ['.webp'], category: 'image' }],
            },
        },
    },
];

export const CONTENT_TYPES_ENDPOINTS: Endpoint[] = [
    {
        slug: 'search',
        task: 'content-type-ref',
        summary: 'Search',
        description:
            'Content types with what each is for, their extensions and the header line, common ones first. Searches types, uses and extensions; leave input out for every type.',
        input: 'text',
        inputAbout: 'A type, an extension or a use (json, .csv, form)',
        optionalInput: true,
        options: z.object({
            category: category(CONTENT_CLASSES),
            commonOnly: z.boolean().default(false).describe('Only the common ones'),
        }),
        ready: load,
        run: (o, input) => {
            const { CONTENTS, contentMatches } = lists();
            const { query } = search(input);
            const found = CONTENTS.filter(
                (c) =>
                    (!query || contentMatches(c, query)) &&
                    (o.category === 'all' || c.category === o.category) &&
                    (!o.commonOnly || c.common),
            ).map((c) => ({
                type: c.contentType,
                description: c.description,
                extensions: c.extensions,
                category: c.category,
                common: !!c.common,
                header: `Content-Type: ${c.contentType}`,
            }));
            return carrying(
                found.map((c) => `${c.type}\n${c.description}`).join('\n\n'),
                'content-types.txt',
                found,
            );
        },
        shape: listed('types'),
        example: {
            body: { input: 'csv' },
            result: {
                count: 1,
                types: [
                    {
                        type: 'text/csv',
                        description: 'Comma-separated values',
                        extensions: ['.csv'],
                        category: 'text',
                        common: true,
                        header: 'Content-Type: text/csv',
                    },
                ],
            },
        },
    },
];

export const ASCII_ENDPOINTS: Endpoint[] = [
    {
        slug: 'search',
        task: 'ascii-ref',
        summary: 'Search',
        description:
            'The 256 characters of ASCII and Latin-1 with every way to write each: decimal, hex, octal, binary, Unicode, HTML, URL and escape. A number (65), hex (0x41) or the character itself finds that one; words search names. Leave input out for all 256.',
        input: 'text',
        inputAbout: 'A number (65), hex (0x41), a character (A) or words (line feed)',
        optionalInput: true,
        options: z.object({ category: category(ASCII_CLASSES) }),
        ready: load,
        run: (o, input) => {
            const { ASCII, asciiForms, asciiMatches } = lists();
            const { raw, query } = search(input);
            const found = ASCII.filter(
                (e) =>
                    (!query || asciiMatches(e, query, raw)) &&
                    (o.category === 'all' || e.category === o.category),
            ).map((e) => ({
                decimal: e.decimal,
                name: e.name,
                description: e.description,
                category: e.category,
                ...Object.fromEntries(
                    asciiForms(e)
                        .filter((f) => f.label !== 'Decimal')
                        .map((f) => [f.label.toLowerCase(), f.value]),
                ),
            }));
            return carrying(
                found
                    .map(
                        (e) =>
                            `${e.decimal}  ${(e as Record<string, unknown>).hexadecimal}  ${e.name}`,
                    )
                    .join('\n'),
                'ascii.txt',
                found,
            );
        },
        shape: listed('characters'),
        example: {
            body: { input: '65' },
            result: {
                count: 1,
                characters: [
                    {
                        decimal: 65,
                        name: 'Uppercase A',
                        description: 'Uppercase A',
                        category: 'printable',
                        character: 'A',
                        hexadecimal: '0x41',
                        octal: '0o101',
                        binary: '01000001',
                        unicode: 'U+0041',
                        html: '&#65;',
                        url: '%41',
                        escape: '\\x41',
                    },
                ],
            },
        },
    },
];
