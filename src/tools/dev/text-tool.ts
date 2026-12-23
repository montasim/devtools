import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError, type RunContext, type ToolEffects } from '@/tools/define';

type TextToolSetup<Shape extends z.ZodRawShape> = {
    id: string;
    description: string;
    options?: Shape;
    run: (
        input: string,
        options: z.infer<z.ZodObject<Shape>>,
        context: RunContext,
    ) => string | Promise<string>;
    summary?: (result: string, options: z.infer<z.ZodObject<Shape>>, input: string) => string[];
    downloads?: string[];
    api: [string, string];
    effects?: ToolEffects;
    varies?: boolean;
    examples: [string, Partial<z.infer<z.ZodObject<Shape>>>, string][];
};

export const bytesOf = (text: string) => new TextEncoder().encode(text);

export const sizeChange = (result: string, _options: unknown, input: string) => {
    const before = bytesOf(input).length;
    const after = bytesOf(result).length;
    const saved = before ? Math.round((1 - after / before) * 100) : 0;
    return [
        `${before.toLocaleString('en')} B → ${after.toLocaleString('en')} B`,
        saved > 0 ? `${saved}% smaller` : 'No smaller',
    ];
};

export const lineSummary = (result: string) => [
    countOf(result.split('\n').length, 'line'),
    countOf([...result].length, 'character'),
];

export function textTool<Shape extends z.ZodRawShape = Record<string, never>>(
    setup: TextToolSetup<Shape>,
) {
    return defineTool<z.ZodObject<Shape>, string, string>({
        id: setup.id,
        description: setup.description,
        input: 'text',
        output: 'text',
        options: z.object(setup.options ?? ({} as Shape)),
        run: setup.run,
        summary: setup.summary ?? lineSummary,
        downloads: setup.downloads ?? ['Text'],
        emailText: (result) => result,
        effects: setup.effects ?? 'none',
        runsIn: 'page',
        api: { group: setup.api[0], slug: setup.api[1] },
        ...(setup.varies ? { varies: true } : {}),
        examples: setup.examples.map(([input, options, result]) => ({ input, options, result })),
    });
}

export const fail = (title: string, detail: string): never => {
    throw new ToolError(title, detail);
};

export function utf8Text(bytes: Uint8Array) {
    try {
        return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
        throw new ToolError(
            'Not text',
            'The bytes were read, but they aren’t UTF-8 text. They may be a file or be cut off.',
        );
    }
}

export const base64Of = (bytes: Uint8Array) => {
    let binary = '';
    for (let at = 0; at < bytes.length; at += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    return btoa(binary);
};

export const base64urlOf = (bytes: Uint8Array) =>
    base64Of(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function readBase64(text: string) {
    const clean = text
        .trim()
        .replace(/^data:[^,]*;base64,/i, '')
        .replace(/\s+/g, '');
    const bad = clean.search(/[^A-Za-z0-9+/_=-]/);
    if (bad >= 0)
        throw new ToolError(
            'Not valid Base64',
            `Character ${bad + 1} is “${[...clean.slice(bad)][0] ?? ''}”, which Base64 never uses.`,
        );
    const body = clean.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/');
    if (body.includes('='))
        throw new ToolError('Not valid Base64', 'There is a “=” before the end of the text.');
    if (!body || body.length % 4 === 1)
        throw new ToolError(
            'Not valid Base64',
            'The length can’t be right: a character is missing or extra.',
        );
    return Uint8Array.from(atob(body), (char) => char.charCodeAt(0));
}

console.assert(
    base64Of(bytesOf('foobar')) === 'Zm9vYmFy' && utf8Text(readBase64('Zm9vYg')) === 'foob',
    'RFC 4648 Base64 vectors',
);
