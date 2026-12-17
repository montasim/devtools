import { z } from 'zod';

export type ToolKind = 'text' | 'json' | 'image' | 'pdf' | 'audio' | 'video' | 'files';
export type ToolEffects = 'none' | 'network' | 'secret';
export type ToolPlace = 'page' | 'worker' | 'model';

export type RunContext = {
    signal: AbortSignal;
    progress: (done: number, total: number) => void;
};

export class ToolError extends Error {
    readonly detail: string;

    constructor(title: string, detail: string) {
        super(title);
        this.name = 'ToolError';
        this.detail = detail;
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
    effects: ToolEffects;
    runsIn: ToolPlace;
    api?: { group: string; slug: string };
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
    const parsed = schema.safeParse(values);
    return parsed.success ? parsed.data : schema.parse({});
};

export const idleContext = (): RunContext => ({
    signal: new AbortController().signal,
    progress: () => undefined,
});
