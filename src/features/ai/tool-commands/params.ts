/**
 * A REST endpoint's options as action parameters, so the settings reader (fillSettings) reads
 * them from a request like an image or PDF page's fields, and back into the options the endpoint
 * takes. Pure, so the routing bench runs it in Node too.
 */
import type { Param } from '@/features/ai/file-commands/actions';
import type { Args } from '@/features/ai/file-commands/settings';

/** One option as JSON Schema (z.toJSONSchema) gives it. */
export interface SchemaOption {
    type?: string;
    enum?: unknown[];
    anyOf?: { const?: unknown; type?: string }[];
    minimum?: number;
    maximum?: number;
    description?: string;
    default?: unknown;
}

export const humanize = (key: string) =>
    key
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[_-]/g, ' ')
        .toLowerCase();

/**
 * A setting's name as the chat shows it: its description up to any explanation ("Indentation: 2
 * or 4 spaces" → "Indentation"), or its key when the description is a list of choices.
 */
export function settingLabel(key: string, description: string) {
    const short = description.replace(/\s*[(:].*$/s, '').trim();
    return /^"/.test(description) || !short
        ? humanize(key).replace(/^./, (c) => c.toUpperCase())
        : short;
}

const choicesOf = (o: SchemaOption) =>
    o.enum ?? o.anyOf?.map((x) => x.const).filter((x) => x !== undefined);

/** One option as an action parameter: its description is its label, as a page field's label is. */
export function paramOf(key: string, o: SchemaOption): Param | null {
    const description = o.description ?? humanize(key);
    const choices = choicesOf(o);
    if (choices?.length) return { type: 'string', description, enum: choices.map(String) };
    if (o.type === 'boolean') return { type: 'string', description, enum: ['On', 'Off'] };
    if (o.type === 'number' || o.type === 'integer')
        return { type: 'number', description, minimum: o.minimum, maximum: o.maximum };
    // A number typed as text (calculator fields keep what was typed: "36", "2/5"): read as a number
    if (o.type === 'string' && typeof o.default === 'string' && /^-?\d+(\.\d+)?$/.test(o.default))
        return { type: 'number', description };
    // A date field: the reader's date rule takes it ("week number for 2026-12-28")
    if (
        o.type === 'string' &&
        typeof o.default === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(o.default)
    )
        return { type: 'string', description: `${description} (YYYY-MM-DD)` };
    if (o.type === 'string') return { type: 'string', description };
    return null; // arrays and objects: not read from words
}

/** An option's default as the settings show it (On/Off for a switch). */
export function shownDefault(o: SchemaOption): string | number | undefined {
    if (o.default === undefined || o.default === null) return undefined;
    if (typeof o.default === 'boolean') return o.default ? 'On' : 'Off';
    if (typeof o.default === 'number') return o.default;
    return typeof o.default === 'string' ? o.default : undefined;
}

/** Settings read or edited (strings and numbers) as the options the endpoint takes. */
export function toOptions(settings: Args, schema: Record<string, SchemaOption>) {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(settings)) {
        const o = schema[key];
        if (!o || value === '' || value === undefined) continue;
        const choices = choicesOf(o);
        const match = choices?.find((c) => String(c) === String(value));
        if (match !== undefined) out[key] = match;
        else if (o.type === 'boolean') out[key] = value === 'On' || value === 'true';
        else if (o.type === 'number' || o.type === 'integer') out[key] = Number(value);
        else out[key] = String(value);
    }
    return out;
}

// Self-check
console.assert(
    JSON.stringify(
        toOptions(
            { sortKeys: 'On', indent: '4', name: 36 },
            {
                sortKeys: { type: 'boolean' },
                indent: { anyOf: [{ const: 2 }, { const: 4 }, { const: 'tab' }] },
                name: { type: 'string' },
            },
        ),
    ) === '{"sortKeys":true,"indent":4,"name":"36"}',
    'toOptions',
);
