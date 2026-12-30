import { z } from 'zod';

import { currentChoice } from '@/lib/american-units';
import type { ModelFallback, ModelNeed } from '@/lib/model-consent';

export type ToolKind = 'none' | 'text' | 'json' | 'image' | 'pdf' | 'audio' | 'video' | 'files';
export type ToolEffects = 'none' | 'network' | 'secret';
export type ToolPlace = 'page' | 'worker' | 'model';

export type RunContext = {
    tool?: string;
    signal: AbortSignal;
    progress: (done: number, total: number) => void;
    stage?: (label: string) => void;
};

export type ToolAction = { label: string; run: () => void; ask?: boolean };

export type ToolHelp = {
    tool?: string;
    label?: string;
    values?: Record<string, string | number | boolean>;
};

export class ToolError extends Error {
    readonly detail: string;
    readonly action?: ToolAction;
    readonly help?: ToolHelp;

    constructor(title: string, detail: string, next?: ToolAction | ToolHelp) {
        super(title);
        this.name = 'ToolError';
        this.detail = detail;
        if (next && 'run' in next) this.action = next;
        else this.help = next;
    }
}

export type ToolExample<Input, Options, Result> = {
    input: Input;
    options: Partial<Options>;
    result: Result;
};

export type ToolDefinition<
    Schema extends z.ZodObject = z.ZodObject,
    Input = string,
    Result = string,
> = {
    id: string;
    description: string;
    input: ToolKind;
    output: ToolKind;
    options: Schema;
    run: (input: Input, options: z.infer<Schema>, context: RunContext) => Result | Promise<Result>;
    summary: (result: Result, options: z.infer<Schema>, input: Input) => string[];
    downloads: string[];
    emailText: (result: Result) => string;
    shareText?: (result: Result, withSecrets: boolean) => string;
    openInput?: boolean;
    effects: ToolEffects;
    runsIn: ToolPlace;
    workerFrom?: number;
    api?: { group: string; slug: string };
    varies?: boolean;
    models?: (options: z.infer<Schema>) => ModelNeed[] | Promise<ModelNeed[]>;
    modelFallback?: ModelFallback;
    examples: ToolExample<Input, z.infer<Schema>, Result>[];
};

export function defineTool<Schema extends z.ZodObject, Input = string, Result = string>(
    definition: ToolDefinition<Schema, Input, Result>,
) {
    return definition;
}

export const optionsOf = <Schema extends z.ZodObject>(
    schema: Schema,
    values: Record<string, unknown>,
): z.infer<Schema> => {
    const given: Record<string, unknown> = Object.fromEntries(
        Object.entries(values)
            .map((entry) => (isText(schema.shape[entry[0]]) ? entry : decodeList(entry)))
            .map(([key, value]) => [key, choiceCase(schema.shape[key], value)]),
    );
    const parsed = schema.safeParse(given);
    if (parsed.success) return parsed.data;
    for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        const range = numberRange(schema.shape[key]);
        const value = given[key];
        if (range && typeof value === 'number' && Number.isFinite(value))
            given[key] = Math.min(
                range.maxValue ?? value,
                Math.max(range.minValue ?? value, value),
            );
        else given[key] = undefined;
    }
    const kept = schema.safeParse(given);
    return kept.success ? kept.data : schema.parse({});
};

type NumberField = {
    type?: string;
    minValue?: number | null;
    maxValue?: number | null;
    def?: { innerType?: unknown; out?: unknown };
};

function numberRange(field: unknown) {
    let inner = field as NumberField | undefined;
    while (inner?.def?.innerType ?? inner?.def?.out)
        inner = (inner?.def?.innerType ?? inner?.def?.out) as NumberField;
    return inner?.type === 'number' ? inner : undefined;
}

const innerOf = (field: unknown) => {
    let inner = field;
    while (inner instanceof z.ZodDefault || inner instanceof z.ZodOptional)
        inner = inner.def.innerType;
    return inner;
};

const isText = (field: unknown) => innerOf(field) instanceof z.ZodString;

export function choiceCase(field: unknown, value: unknown) {
    const inner = innerOf(field);
    if (typeof value !== 'string' || !(inner instanceof z.ZodEnum)) return value;
    return currentChoice(inner.options.map(String), value);
}

function decodeList([key, value]: [string, unknown]): [string, unknown] {
    if (typeof value !== 'string' || !value.startsWith('[')) return [key, value];
    try {
        const list: unknown = JSON.parse(value);
        return [key, Array.isArray(list) ? list : value];
    } catch {
        return [key, value];
    }
}

console.assert(
    optionsOf(z.object({ days: z.string().default('') }), { days: '["2026-01-07"]' }).days ===
        '["2026-01-07"]',
    'a text setting that holds a list stays text',
);

console.assert(
    JSON.stringify(
        optionsOf(
            z.object({
                length: z.number().int().min(1).max(1024).default(16),
                characters: z.string().min(1).default('ABC'),
            }),
            { length: 2000, characters: 'abc' },
        ),
    ) === '{"length":1024,"characters":"abc"}' &&
        optionsOf(z.object({ length: z.number().min(1).max(9).default(4) }), { length: 0 })
            .length === 1 &&
        optionsOf(
            z.object({
                size: z.preprocess((value) => value, z.number().max(9)).default(4),
            }),
            { size: 20 },
        ).size === 9,
    'an out-of-range number is clamped and the other settings are kept',
);

console.assert(
    JSON.stringify(
        optionsOf(z.object({ steps: z.array(z.string()).default([]) }), { steps: '["a","b"]' }),
    ) === '{"steps":["a","b"]}',
    'list settings stored as JSON text become arrays',
);

console.assert(
    optionsOf(z.object({ format: z.enum(['plain', 'html']).default('plain') }), { format: 'HTML' })
        .format === 'html',
    'a choice shown in capitals still picks its option',
);

export const idleContext = (): RunContext => ({
    signal: new AbortController().signal,
    progress: () => undefined,
});
