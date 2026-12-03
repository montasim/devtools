import { z } from 'zod';

import type { TaskResult } from '@/features/json/tasks/run-task';

import { type Endpoint, output, type Ran } from './endpoint';

/**
 * The REST API of the GraphQL tool: the page's own engine (format, minify, validate) and, for an
 * endpoint, the page's own request (sent from this server, public addresses only). Headers are not
 * taken here: a saved or shared API call would carry them, and they are usually secrets.
 */

const gql = () => import('@/features/graphql/graphql');
const code = (text: string, filename: string, language: 'graphql' | 'json', data?: object) =>
    ({
        view: { kind: 'code', text, language, wrap: false },
        copy: text,
        filename,
        mime: language === 'json' ? 'application/json' : 'application/graphql',
        data,
    }) as TaskResult & { data?: object };
const dataOf = (r: Ran) => (r.result as TaskResult & { data: object }).data;

async function post(endpoint: string, body: object) {
    const { sendRequest } = await import('@/features/network/network.functions');
    const r = await sendRequest({
        data: {
            method: 'POST',
            url: endpoint,
            headers: [
                ['content-type', 'application/json'],
                ['accept', 'application/json'],
            ],
            body: JSON.stringify(body),
        },
    });
    if (!r.ok) throw new Error(r.error);
    return r.response;
}

const QUERY = 'query Hero($id: ID!) { hero(id: $id) { name friends { name } } }';

export const GRAPHQL_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'graphql-format',
        summary: 'Format',
        description:
            'Lay out a GraphQL query or schema the standard way (graphql-js’s printer). Comments are not kept.',
        input: 'text',
        inputAbout: 'A GraphQL query or schema (SDL)',
        output: 'graphql',
        options: z.object({}).strict(),
        run: async (_o, input) => {
            const r = await (await gql()).formatGraphql(input);
            return code(r.output, 'query.graphql', 'graphql', r.summary);
        },
        shape: (r) => ({ ...output(r), ...dataOf(r) }),
        example: {
            body: { input: 'query User{user(id:1){name}}' },
            result: {
                output: 'query User {\n  user(id: 1) {\n    name\n  }\n}',
                operations: [{ kind: 'query', name: 'User' }],
                fragments: [],
            },
        },
    },
    {
        slug: 'minify',
        task: 'graphql-minify',
        summary: 'Minify',
        description:
            'A query on as few characters as it can take: whitespace, commas and comments dropped.',
        input: 'text',
        inputAbout: 'A GraphQL query or schema (SDL)',
        output: 'graphql',
        options: z.object({}).strict(),
        run: async (_o, input) => {
            const r = await (await gql()).minifyGraphql(input);
            return code(r.output, 'query.min.graphql', 'graphql', r.summary);
        },
        shape: (r) => ({ ...output(r), ...dataOf(r) }),
        example: {
            body: {
                input: 'query {\n  user(id: 1) {\n    name # the full name\n    email\n  }\n}',
            },
            result: {
                output: 'query{user(id:1){name email}}',
                operations: [{ kind: 'query', name: '(anonymous)' }],
                fragments: [],
            },
        },
    },
    {
        slug: 'validate',
        task: 'graphql-validate',
        summary: 'Validate',
        description:
            'Is the query right? Without a schema only its syntax is checked; with one (SDL in `schema`), every field, argument, variable and fragment is checked against it. A query with problems is an answer (valid: false), not a failed call; a schema that can’t be read is.',
        input: 'text',
        inputAbout: 'A GraphQL query',
        options: z.object({
            schema: z
                .string()
                .max(1_000_000)
                .default('')
                .describe('The schema to check against, as SDL (optional)'),
        }),
        run: async (o, input) => {
            const v = await (await gql()).validateGraphql(input, o.schema as string);
            const text = JSON.stringify(v, null, 2);
            return code(text, 'validation.json', 'json', v);
        },
        shape: dataOf,
        example: {
            body: {
                input: '{ user(id: 1) { name age } }',
                options: {
                    schema: 'type Query { user(id: ID!): User }\ntype User { name: String }',
                },
            },
            result: {
                valid: false,
                against: 'schema',
                problems: [
                    {
                        message: 'Cannot query field "age" on type "User". Did you mean "name"?',
                        line: 1,
                        col: 22,
                    },
                ],
                summary: { operations: [{ kind: 'query', name: '(anonymous)' }], fragments: [] },
            },
        },
    },
    {
        slug: 'request',
        task: 'graphql-request',
        summary: 'Request',
        description:
            'Send the query to a GraphQL endpoint (POST, JSON) from this server and return its answer. Only public addresses are reached; headers can’t be set here (use the page, or call the endpoint yourself).',
        input: 'text',
        inputAbout: 'A GraphQL query',
        output: 'json',
        options: z.object({
            endpoint: z.string().url().describe('The GraphQL endpoint (https://…)'),
            variables: z
                .record(z.string(), z.unknown())
                .default({})
                .describe('The query’s variables'),
        }),
        run: async (o, input) => {
            const vars = o.variables as Record<string, unknown>;
            const r = await post(o.endpoint as string, {
                query: input,
                ...(Object.keys(vars).length && { variables: vars }),
            });
            let body: unknown = r.body;
            try {
                body = JSON.parse(r.body);
            } catch {
                /* not JSON: returned as text */
            }
            const data = { status: r.status, statusText: r.statusText, time: r.time, body };
            return code(JSON.stringify(body, null, 2), 'response.json', 'json', data);
        },
        shape: dataOf,
        example: {
            body: {
                input: QUERY,
                options: { endpoint: 'https://example.com/graphql', variables: { id: '1000' } },
            },
            result: {
                status: 200,
                statusText: 'OK',
                time: 182,
                body: {
                    data: { hero: { name: 'Luke', friends: [{ name: 'Han' }, { name: 'Leia' }] } },
                },
            },
            varies: true,
            live: true,
        },
    },
    {
        slug: 'introspect',
        task: 'graphql-request',
        summary: 'Introspect',
        description:
            'Ask an endpoint for its schema (the standard introspection query) and return it as SDL, with each type and its fields.',
        input: 'none',
        output: 'graphql',
        options: z.object({
            endpoint: z.string().url().describe('The GraphQL endpoint (https://…)'),
        }),
        run: async (o) => {
            const g = await gql();
            const r = await post(o.endpoint as string, { query: await g.introspectionQuery() });
            if (r.status >= 400)
                throw new Error(`The endpoint answered ${r.status} ${r.statusText}`.trim());
            let json: unknown;
            try {
                json = JSON.parse(r.body);
            } catch {
                throw new Error('The endpoint didn’t answer with JSON');
            }
            const s = await g.readIntrospection(json);
            return code(s.sdl, 'schema.graphql', 'graphql', s);
        },
        shape: (r) => {
            const s = dataOf(r) as { sdl: string; types: object[] };
            return { output: s.sdl, types: s.types };
        },
        example: {
            body: { options: { endpoint: 'https://example.com/graphql' } },
            result: {
                output: 'type Query {\n  hero(id: ID!): Character\n}\n\ntype Character {\n  name: String\n}',
                types: [
                    { name: 'Character', kind: 'type', fields: ['name: String'] },
                    { name: 'Query', kind: 'type', fields: ['hero: Character'] },
                ],
            },
            varies: true,
            live: true,
        },
    },
];
