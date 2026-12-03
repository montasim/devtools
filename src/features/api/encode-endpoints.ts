import { z } from 'zod';

import { ENTITY_MODES, type EntityMode, type UrlMode } from '@/features/json/engine/encode';

import { type Endpoint, noOptions } from './endpoint';

/**
 * The REST API of the text encoders (/api/v1/tools/<tool>/<slug>): Base64, URL and HTML entities,
 * one endpoint per task on their pages, with the same settings.
 */

const output = ({ result }: { result: { copy: string | null } }) => ({ output: result.copy ?? '' });

export const BASE64_ENDPOINTS: Endpoint[] = [
    {
        slug: 'encode',
        task: 'b64-encode',
        summary: 'Encode',
        description: 'Text (as UTF-8) to Base64, optionally URL-safe.',
        input: 'text',
        output: 'text',
        options: z.object({
            urlSafe: z
                .boolean()
                .default(false)
                .describe(
                    'Use - and _ instead of + and /, without = padding (for addresses and file names)',
                ),
        }),
        apply: (o, into) => {
            into.b64UrlSafe = o.urlSafe as boolean;
        },
        shape: output,
        example: { body: { input: 'Hello, world!' }, result: { output: 'SGVsbG8sIHdvcmxkIQ==' } },
    },
    {
        slug: 'decode',
        task: 'b64-decode',
        summary: 'Decode',
        description:
            'Base64 (standard or URL-safe, with or without padding) back into text. Base64 of a file is a 422: use to-file.',
        input: 'text',
        inputAbout: 'Base64 text',
        output: 'text',
        options: noOptions,
        shape: output,
        example: { body: { input: 'SGVsbG8sIHdvcmxkIQ==' }, result: { output: 'Hello, world!' } },
    },
    {
        slug: 'to-file',
        task: 'b64-to-file',
        summary: 'To file',
        description:
            'What a Base64 string or data: URL holds: its type (declared or found from the first bytes), size and a data: URL. ?raw=1 sends the file itself.',
        input: 'text',
        inputAbout: 'Base64 text or a data: URL',
        options: noOptions,
        shape: ({ result }) => {
            if (result.view.kind !== 'media') return {};
            const { mime, extension, category, bytes, dataUrl } = result.view.info;
            return { mime, extension, category, bytes, dataUrl };
        },
        raw: ({ result }) => {
            const info = result.view.kind === 'media' ? result.view.info : null;
            return {
                body: Uint8Array.from(atob(info?.base64 ?? ''), (c) => c.charCodeAt(0)),
                mime: info?.mime ?? 'application/octet-stream',
            };
        },
        example: {
            body: { input: 'data:text/plain;base64,SGk=' },
            result: {
                mime: 'text/plain',
                extension: 'txt',
                category: 'other',
                bytes: 2,
                dataUrl: 'data:text/plain;base64,SGk=',
            },
        },
    },
];

export const URL_ENDPOINTS: Endpoint[] = [
    {
        slug: 'encode',
        task: 'url-encode',
        summary: 'Encode',
        description:
            'Percent-encode text: one query value (also encodes / ? & =) or a whole address (keeps them).',
        input: 'text',
        output: 'text',
        options: z.object({
            mode: z
                .enum(['component', 'uri'])
                .default('component')
                .describe(
                    '"component": one value (encodeURIComponent); "uri": a whole address (encodeURI)',
                ),
        }),
        apply: (o, into) => {
            into.urlMode = o.mode as UrlMode;
        },
        shape: output,
        example: {
            body: { input: 'name=Ada Lovelace&city=London' },
            result: { output: 'name%3DAda%20Lovelace%26city%3DLondon' },
        },
    },
    {
        slug: 'decode',
        task: 'url-decode',
        summary: 'Decode',
        description: 'Percent-encoded text back into plain text. A broken %-code is a 422.',
        input: 'text',
        inputAbout: 'Percent-encoded text',
        output: 'text',
        options: noOptions,
        shape: output,
        example: {
            body: { input: 'name%3DAda%20Lovelace' },
            result: { output: 'name=Ada Lovelace' },
        },
    },
];

const ENTITY = ENTITY_MODES.map((m) => m.value) as [EntityMode, ...EntityMode[]];

export const HTML_ENTITY_ENDPOINTS: Endpoint[] = [
    {
        slug: 'encode',
        task: 'html-encode',
        summary: 'Encode',
        description:
            'Escape text for HTML: named (&copy;), decimal (&#169;) or hex (&#xA9;) entities.',
        input: 'text',
        output: 'text',
        options: z.object({
            mode: z
                .enum(ENTITY)
                .default('named')
                .describe('"named" (&copy;), "decimal" (&#169;) or "hexadecimal" (&#xA9;)'),
        }),
        apply: (o, into) => {
            into.entityMode = o.mode as EntityMode;
        },
        shape: output,
        example: {
            body: { input: '<p>Tom & Jerry © 2026</p>' },
            result: { output: '&lt;p&gt;Tom &amp; Jerry &copy; 2026&lt;/p&gt;' },
        },
    },
    {
        slug: 'decode',
        task: 'html-decode',
        summary: 'Decode',
        description: 'Named, decimal and hex entities back into the characters they stand for.',
        input: 'text',
        inputAbout: 'Text with HTML entities',
        output: 'text',
        options: noOptions,
        shape: output,
        example: {
            body: { input: '&lt;p&gt;Tom &amp; Jerry &copy;&lt;/p&gt;' },
            result: { output: '<p>Tom & Jerry ©</p>' },
        },
    },
];
