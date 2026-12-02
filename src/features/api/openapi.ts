import { z } from 'zod';

import { JSON_ENDPOINTS, MAX_INPUT } from './json-endpoints';

const errorSchema = {
    type: 'object',
    properties: {
        error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
                code: { type: 'string', example: 'invalid_input' },
                message: { type: 'string' },
                field: { type: 'string', description: 'Which input the problem is in' },
                line: { type: 'integer' },
                col: { type: 'integer' },
                hint: { type: 'string', description: 'How to fix it' },
            },
        },
    },
};
const errorResponse = (description: string) => ({
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const anyJson = { description: 'JSON text, or any JSON value' };

/** The OpenAPI 3.1 document for /api/v1, built from the endpoint list so it can't drift. */
export function openApiDocument(origin: string) {
    const paths: Record<string, object> = {};
    for (const e of JSON_ENDPOINTS) {
        const input =
            e.input === 'text'
                ? { type: 'string', maxLength: MAX_INPUT }
                : { ...anyJson, maxLength: MAX_INPUT };
        const options = z.toJSONSchema(e.options, {
            io: 'input',
            unrepresentable: 'any',
        }) as Record<string, unknown>;
        delete options.$schema;
        const body = {
            type: 'object',
            required: e.pair ? ['a', 'b'] : ['input'],
            properties: {
                ...(e.pair
                    ? {
                          a: { ...input, description: 'The original' },
                          b: { ...input, description: 'The changed version' },
                      }
                    : { input }),
                ...(Object.keys((options.properties as object | undefined) ?? {}).length
                    ? { options }
                    : {}),
            },
        };
        const raws = ['1', ...Object.keys(e.raws ?? {})];
        paths[`/api/v1/tools/json/${e.slug}`] = {
            post: {
                operationId: `json_${e.slug.replace(/-/g, '_')}`,
                tags: ['JSON'],
                summary: e.summary,
                description: e.description,
                parameters: [
                    {
                        name: 'raw',
                        in: 'query',
                        required: false,
                        description: `Send the output itself instead of JSON (${raws.join(', ')})`,
                        schema: { type: 'string', enum: raws },
                    },
                ],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: body, example: e.example.body } },
                },
                responses: {
                    200: {
                        description: 'Done',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        task: { type: 'string', const: e.slug },
                                        result: { type: 'object' },
                                    },
                                },
                                example: { task: e.slug, result: e.example.result },
                            },
                        },
                    },
                    400: errorResponse('The request is missing something or has a bad option'),
                    401: errorResponse('No API key, or the key is unknown or revoked'),
                    413: errorResponse('The input or the body is too large'),
                    422: errorResponse('The input is not valid, or can’t be converted'),
                    429: errorResponse('Over the rate limit for this key'),
                },
            },
        };
    }
    paths['/api/v1/keys'] = {
        post: {
            operationId: 'keys_request',
            tags: ['Keys'],
            security: [],
            summary: 'Ask for an API key',
            description:
                'Emails a one-time link that confirms the address and shows the new key once.',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            required: ['name', 'email'],
                            properties: {
                                name: { type: 'string', maxLength: 60 },
                                email: { type: 'string', format: 'email' },
                            },
                        },
                    },
                },
            },
            responses: {
                202: { description: 'The email is on its way' },
                400: errorResponse('Bad name or email'),
                429: errorResponse('Too many requests'),
            },
        },
    };
    paths['/api/v1/keys/current'] = {
        delete: {
            operationId: 'keys_revoke',
            tags: ['Keys'],
            summary: 'Revoke the key you send',
            responses: {
                200: { description: 'Revoked' },
                401: errorResponse('No key sent'),
                404: errorResponse('Unknown or already revoked'),
            },
        },
    };
    return {
        openapi: '3.1.0',
        info: {
            title: 'DevTools API',
            version: '1.0.0',
            description:
                'Everything the DevTools pages do, over REST. Send your key as "Authorization: Bearer dtk_…". Nothing you send is stored. 300 calls a minute per key.',
        },
        servers: [{ url: origin }],
        security: [{ bearer: [] }],
        tags: [
            {
                name: 'JSON',
                description: 'The JSON tool: format, convert, validate, compare and inspect JSON',
            },
            { name: 'Keys', description: 'Get and revoke API keys' },
        ],
        paths,
        components: {
            securitySchemes: {
                bearer: { type: 'http', scheme: 'bearer', description: 'An API key (dtk_…)' },
            },
            schemas: { Error: errorSchema },
        },
    };
}
