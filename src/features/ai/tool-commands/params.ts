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
    if (typeof o.default === 'string') return o.default;
    // Lists and objects (jq flags, cron fields) are edited as JSON
    return JSON.stringify(o.default);
}

const structured = (o: SchemaOption) =>
    ['array', 'object'].includes(o.type ?? '') ||
    Boolean(o.anyOf?.some((x) => ['array', 'object'].includes(x.type ?? '')));

/** A list or object setting from its text: JSON, or for a list "a, b, c". Undefined: unreadable. */
function structuredValue(value: string, o: SchemaOption) {
    try {
        return JSON.parse(value) as unknown;
    } catch {
        const list = o.type === 'array' || o.anyOf?.some((x) => x.type === 'array');
        return list
            ? value
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean)
            : undefined;
    }
}

/** The required settings a run would go without: their labels, to ask for. */
export function missingRequired(
    settings: Args,
    required: readonly string[],
    schema: Record<string, SchemaOption>,
) {
    return required
        .filter((k) => settings[k] === undefined || String(settings[k]).trim() === '')
        .map((k) => settingLabel(k, schema[k]?.description ?? ''));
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
        else if (o.type === 'boolean')
            out[key] = (value as unknown) === true || value === 'On' || value === 'true';
        else if (o.type === 'number' || o.type === 'integer') out[key] = Number(value);
        else if (structured(o)) {
            // Unreadable: leave it out, so the endpoint keeps its default
            const parsed = structuredValue(String(value), o);
            if (parsed !== undefined) out[key] = parsed;
        } else out[key] = String(value);
    }
    return out;
}

// Self-check
console.assert(
    JSON.stringify(
        toOptions(
            {
                sortKeys: 'On',
                urlSafe: true as unknown as string,
                indent: '4',
                name: 36,
                flags: 'a, b',
                steps: '["x"]',
                cron: '{',
                map: '{"a":1}',
            },
            {
                sortKeys: { type: 'boolean' },
                urlSafe: { type: 'boolean' },
                indent: { anyOf: [{ const: 2 }, { const: 4 }, { const: 'tab' }] },
                name: { type: 'string' },
                flags: { type: 'array' },
                steps: { type: 'array' },
                cron: { type: 'object' },
                map: { type: 'object' },
            },
        ),
    ) ===
        '{"sortKeys":true,"urlSafe":true,"indent":4,"name":"36","flags":["a","b"],"steps":["x"],"map":{"a":1}}',
    'toOptions',
);
