import { z } from 'zod';

import { htmlToJsx } from '@/features/json/engine/html-to-jsx';
import { svgToCss } from '@/features/json/engine/svg-to-css';
import { checksum, CRC_PRESETS, type CrcPreset, luhnResult } from '@/features/utilities/checksum';

import type { Endpoint, Ran } from './endpoint';
import { asData, carrying } from './generators-endpoints';

export const HTML_JSX_ENDPOINT: Endpoint = {
    slug: 'jsx',
    task: 'html-jsx',
    summary: 'HTML to JSX',
    description:
        'Convert HTML attributes and inline styles to JSX and optionally wrap the output in a named component.',
    input: 'text',
    output: 'typescript',
    maxInput: 500_000,
    options: z.object({
        component: z.boolean().default(false),
        componentName: z.string().max(64).default('Component'),
    }),
    run: (options, input) => {
        const result = htmlToJsx(input, {
            component: options.component === true,
            componentName: String(options.componentName),
        });
        if (!result.ok) throw new Error(result.error);
        if (!result.value) throw new Error('This input contains no JSX elements or text.');
        return carrying(result.value, 'converted.jsx', {
            output: result.value,
            handlers: result.handlers,
        });
    },
    shape: asData,
    example: {
        body: { input: '<b class="a">Hi</b>' },
        result: { output: '<b className="a">Hi</b>', handlers: 0 },
    },
};

const svgExample = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>';
export const SVG_ENDPOINTS: Endpoint[] = [
    {
        slug: 'css',
        task: 'svg-css',
        summary: 'SVG to CSS',
        description:
            'Clean an SVG and write both data URIs, CSS background and mask snippets, and an HTML image tag.',
        input: 'text',
        output: 'css',
        maxInput: 500_000,
        options: z.object({ optimize: z.boolean().default(true) }),
        run: async (options, input) => {
            const result = await svgToCss(input, options.optimize === true);
            return carrying(result.backgroundCss, 'svg-image.css', result, 'text/css');
        },
        shape: asData,
        raws: {
            svg: { mime: 'image/svg+xml', build: (r: Ran) => (asData(r) as { svg: string }).svg },
            base64: {
                mime: 'text/plain',
                build: (r: Ran) => (asData(r) as { base64DataUri: string }).base64DataUri,
            },
        },
        example: {
            body: { input: svgExample, options: { optimize: false } },
            result: await svgToCss(svgExample, false),
        },
    },
];

export const CHECKSUM_ENDPOINTS: Endpoint[] = [
    {
        slug: 'crc',
        task: 'check-crc',
        summary: 'CRC checksum',
        description: 'Compute a CRC checksum over UTF-8 or hexadecimal bytes.',
        input: 'text',
        optionalInput: true,
        output: 'text',
        options: z.object({
            preset: z
                .enum(Object.keys(CRC_PRESETS) as [CrcPreset, ...CrcPreset[]])
                .default('CRC-32/ISO-HDLC'),
            encoding: z.enum(['text', 'hex']).default('text'),
        }),
        run: (options, input) => {
            const result = checksum(
                input,
                options.preset as CrcPreset,
                options.encoding as 'text' | 'hex',
            );
            return carrying(result.checksum, 'checksum.txt', result);
        },
        shape: asData,
        example: { body: { input: '123456789' }, result: { checksum: 'CBF43926', bytes: 9 } },
    },
    {
        slug: 'luhn',
        task: 'check-luhn',
        summary: 'Luhn check digit',
        description: 'Generate a Luhn check digit or validate a complete digit string.',
        input: 'text',
        output: 'json',
        options: z.object({ mode: z.enum(['generate', 'validate']).default('generate') }),
        run: (options, input) => {
            const result = luhnResult(input, options.mode as 'generate' | 'validate');
            return carrying(
                JSON.stringify(result, null, 2),
                'luhn.json',
                result,
                'application/json',
            );
        },
        shape: asData,
        example: { body: { input: '7992739871' }, result: { checkDigit: '3' } },
    },
];
