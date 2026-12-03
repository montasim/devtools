/*
 * GraphQL: format, minify and validate queries (against a schema when one is given), build the
 * introspection query and read its answer as SDL. The `graphql` package is loaded on first use, so
 * it downloads only with this tool. Works in the browser and on the server (the REST API).
 */

const load = () => import('graphql');

export interface GqlProblem {
    message: string;
    line?: number;
    col?: number;
}

/** A GraphQL error with where it is, in plain words. */
function problem(e: unknown): GqlProblem {
    const err = e as { message?: string; locations?: readonly { line: number; column: number }[] };
    const at = err.locations?.[0];
    return {
        message: (err.message ?? String(e)).replace(/^Syntax Error: /, ''),
        ...(at && { line: at.line, col: at.column }),
    };
}

export class GqlError extends Error {
    constructor(readonly problem: GqlProblem) {
        super(
            problem.line
                ? `${problem.message} (line ${problem.line}, column ${problem.col})`
                : problem.message,
        );
    }
}

/** What a document holds: operations by kind and name, and fragments. */
export interface GqlSummary {
    operations: { kind: string; name: string }[];
    fragments: string[];
}

async function parsed(text: string) {
    const g = await load();
    try {
        return { g, doc: g.parse(text) };
    } catch (e) {
        throw new GqlError(problem(e));
    }
}

const summary = (doc: import('graphql').DocumentNode): GqlSummary => ({
    operations: doc.definitions
        .filter((d) => d.kind === 'OperationDefinition')
        .map((d) => ({ kind: d.operation, name: d.name?.value ?? '(anonymous)' })),
    fragments: doc.definitions
        .filter((d) => d.kind === 'FragmentDefinition')
        .map((d) => d.name.value),
});

/** The document laid out the standard way (graphql-js's printer). Comments are not kept. */
export async function formatGraphql(text: string) {
    const { g, doc } = await parsed(text);
    return { output: g.print(doc), summary: summary(doc) };
}

/** The document on as few characters as it can take (whitespace, commas and comments dropped). */
export async function minifyGraphql(text: string) {
    const { g, doc } = await parsed(text);
    return { output: g.stripIgnoredCharacters(text), summary: summary(doc) };
}

export interface GqlValidation {
    valid: boolean;
    /** Checked against a schema, or only for syntax. */
    against: 'schema' | 'syntax';
    problems: GqlProblem[];
    summary: GqlSummary | null;
}

/**
 * Is the query right? Without a schema only the syntax is checked; with one (SDL), every field,
 * argument, variable and fragment is checked against it. A broken schema is an error of its own.
 */
export async function validateGraphql(query: string, schemaSdl = ''): Promise<GqlValidation> {
    const g = await load();
    let doc;
    try {
        doc = g.parse(query);
    } catch (e) {
        return {
            valid: false,
            against: schemaSdl.trim() ? 'schema' : 'syntax',
            problems: [problem(e)],
            summary: null,
        };
    }
    if (!schemaSdl.trim())
        return { valid: true, against: 'syntax', problems: [], summary: summary(doc) };
    let schema;
    try {
        schema = g.buildSchema(schemaSdl);
    } catch (e) {
        const p = problem(e);
        throw new GqlError({ ...p, message: `The schema can’t be read: ${p.message}` });
    }
    const problems = g.validate(schema, doc).map(problem);
    return { valid: problems.length === 0, against: 'schema', problems, summary: summary(doc) };
}

/** The standard introspection query (what Introspect sends). */
export async function introspectionQuery() {
    return (await load()).getIntrospectionQuery();
}

export interface GqlType {
    name: string;
    kind: string;
    fields: string[];
}

/** An introspection answer as SDL, and its types with their fields (for the field list). */
export async function readIntrospection(data: unknown): Promise<{ sdl: string; types: GqlType[] }> {
    const g = await load();
    const result = (data as { data?: unknown })?.data ?? data;
    let schema;
    try {
        schema = g.buildClientSchema(result as import('graphql').IntrospectionQuery);
    } catch (e) {
        throw new GqlError({
            message: `The answer isn’t an introspection result: ${problem(e).message}`,
        });
    }
    const types = Object.values(schema.getTypeMap())
        .filter((t) => !t.name.startsWith('__'))
        .map((t) => ({
            name: t.name,
            kind: g.isObjectType(t)
                ? 'type'
                : g.isInputObjectType(t)
                  ? 'input'
                  : g.isInterfaceType(t)
                    ? 'interface'
                    : g.isEnumType(t)
                      ? 'enum'
                      : g.isUnionType(t)
                        ? 'union'
                        : 'scalar',
            fields:
                g.isObjectType(t) || g.isInterfaceType(t) || g.isInputObjectType(t)
                    ? Object.values(t.getFields()).map((f) => `${f.name}: ${String(f.type)}`)
                    : g.isEnumType(t)
                      ? t.getValues().map((v) => v.name)
                      : [],
        }))
        .sort(
            (a, b) =>
                (a.kind === 'scalar' ? 1 : 0) - (b.kind === 'scalar' ? 1 : 0) ||
                a.name.localeCompare(b.name),
        );
    return { sdl: g.printSchema(schema), types };
}
