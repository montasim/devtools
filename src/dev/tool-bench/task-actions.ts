/**
 * The REST tasks as file-command actions, so the shipped settings code (fillSettings) reads their
 * options. Only type imports from the app besides fillSettings, so it runs in Node too
 * (scripts/check-tool-settings.ts).
 */
import type { Action, Param } from '@/features/ai/file-commands/actions';
import { fillSettings } from '@/features/ai/file-commands/settings';

export interface Option {
    type?: string;
    enum?: unknown[];
    anyOf?: { const?: unknown; type?: string }[];
    minimum?: number;
    maximum?: number;
    description?: string;
    default?: unknown;
}
export interface Task {
    id: string;
    tool: string;
    toolName: string;
    label: string;
    summary: string;
    description: string;
    input: 'json' | 'text' | 'none';
    pair: boolean;
    /** Input may be left out (lists, searches). */
    optional?: boolean;
    live: boolean;
    options: Record<string, Option>;
    example: Record<string, unknown>;
}
export interface Test {
    id: string;
    kind: 'plain' | 'casual' | 'settings';
    request: string;
    input?: string | null;
    a?: string;
    settings: Record<string, unknown>;
    alsoOk: string[];
}

const humanize = (key: string) =>
    key
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[_-]/g, ' ')
        .toLowerCase();

/** One option as an action parameter: its description is its label, as a page field's label is. */
export function paramOf(key: string, o: Option): Param | null {
    const description = o.description ?? humanize(key);
    const consts = o.anyOf?.map((x) => x.const).filter((x) => x !== undefined);
    if (o.enum) return { type: 'string', description, enum: o.enum.map(String) };
    if (consts?.length) return { type: 'string', description, enum: consts.map(String) };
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

export function actionsFor(tasks: readonly Task[]) {
    return new Map<string, Action>(
        tasks.map((t) => {
            const properties = Object.fromEntries(
                Object.entries(t.options).flatMap(([k, o]) => {
                    const p = paramOf(k, o);
                    return p ? [[k, p]] : [];
                }),
            );
            return [
                t.id,
                {
                    name: t.id,
                    task: t.id as Action['task'],
                    accept: '',
                    description: t.label,
                    parameters: { type: 'object', properties, required: [] },
                    defaults: {},
                },
            ];
        }),
    );
}

export function sameValue(expected: unknown, got: unknown) {
    if (got === undefined) return false;
    if (typeof expected === 'boolean') return got === (expected ? 'On' : 'Off');
    if (typeof expected === 'number') return Number(got) === expected;
    return String(got).toLowerCase() === String(expected).toLowerCase();
}

/** Expected settings the code can read (not arrays/objects), and how many it got right. */
export function settingsScore(t: Test, actionOf: Map<string, Action>) {
    const action = actionOf.get(t.id)!;
    const readable = Object.entries(t.settings).filter(([k]) => k in action.parameters.properties);
    const got = fillSettings(t.request, action);
    const right = readable.filter(([k, v]) => sameValue(v, got[k])).length;
    return { readable: readable.length, right, all: right === readable.length, got };
}

/**
 * Are the expected values in the request's own words? Numbers and free text must appear as
 * written; a choice needs one of its words; On/Off settings always count. "5 time-ordered UUIDs"
 * (version v7) or a jq filter the request never gives are implied, and scored apart.
 */
export function stated(t: Test, actionOf: Map<string, Action>) {
    const props = actionOf.get(t.id)!.parameters.properties;
    const text = t.request.toLowerCase();
    return Object.entries(t.settings).every(([k, v]) => {
        const p = props[k];
        if (!p || typeof v === 'boolean') return true;
        if (typeof v === 'number') return text.includes(String(v));
        const value = String(v).toLowerCase();
        if (/^[^a-z0-9]$/.test(value)) return true; // a delimiter, named in words ("semicolon")
        if (!p.enum || p.enum.length === 2) return text.includes(value);
        return value.split(/[^a-z0-9]+/).some((w) => w.length > 1 && text.includes(w));
    });
}
