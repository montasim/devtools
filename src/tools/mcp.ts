import { z } from 'zod';

import { runApi } from '@/tools/api-run';
import { type AnyTool, TOOLS } from '@/tools/index';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

type Id = string | number | null;
type Message = { jsonrpc?: string; id?: Id; method?: string; params?: Record<string, unknown> };

export const mcpName = ({ group, slug }: { group: string; slug: string }) =>
    `${group}_${slug}`.replaceAll('-', '_');

const argsFor = (tool: AnyTool) =>
    z.object({
        ...(tool.input === 'none'
            ? {}
            : {
                  input:
                      tool.input === 'text'
                          ? z.string().describe('The text to work on')
                          : z.unknown().describe('What to work on'),
              }),
        options: tool.options.optional(),
    });

const definition = (name: string, tool: AnyTool) => ({
    name,
    description: tool.description,
    inputSchema: z.toJSONSchema(argsFor(tool), { io: 'input', unrepresentable: 'any' }),
});

let made: Map<string, { tool: AnyTool; definition: ReturnType<typeof definition> }> | undefined;

export function mcpTools() {
    made ??= new Map(
        Object.values(TOOLS).flatMap((tool) => {
            if (!tool.api) return [];
            const name = mcpName(tool.api);
            return [[name, { tool, definition: definition(name, tool) }] as const];
        }),
    );
    return made;
}

const done = (id: Id, result: unknown) => ({ jsonrpc: '2.0', id, result });

const refused = (id: Id, code: number, message: string) => ({
    jsonrpc: '2.0',
    id,
    error: { code, message },
});

async function call(id: Id, params: Record<string, unknown> = {}) {
    const found = mcpTools().get(String(params.name));
    if (!found) return refused(id, -32602, `Unknown tool: ${String(params.name)}`);
    const { status, body } = await runApi(found.tool, params.arguments ?? {});
    const text = 'output' in body ? body.output : body.error;
    return done(id, {
        content: [
            { type: 'text', text: typeof text === 'string' ? text : JSON.stringify(text, null, 2) },
        ],
        ...(status === 200 ? {} : { isError: true }),
    });
}

async function answer(message: Message | null): Promise<object | null> {
    if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string')
        return refused(message?.id ?? null, -32600, 'Invalid request');
    const { id, method, params } = message;
    if (id === undefined) return null;
    switch (method) {
        case 'initialize': {
            const asked = String(params?.protocolVersion ?? '');
            return done(id, {
                protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
                capabilities: { tools: { listChanged: false } },
                serverInfo: { name: 'devtools', title: 'DevTools', version: '1.0.0' },
                instructions:
                    'DevTools as MCP tools: format, convert, encode, hash, generate and look up. Names are <group>_<task>; each takes { input, options }, see its schema.',
            });
        }
        case 'ping':
            return done(id, {});
        case 'tools/list':
            return done(id, { tools: [...mcpTools().values()].map((tool) => tool.definition) });
        case 'tools/call':
            return call(id, params);
        case 'resources/list':
            return done(id, { resources: [] });
        case 'prompts/list':
            return done(id, { prompts: [] });
        default:
            return refused(id, -32601, `Method not found: ${method}`);
    }
}

export async function mcpReply(body: unknown): Promise<object | null> {
    if (!Array.isArray(body)) return answer(body as Message);
    if (!body.length) return refused(null, -32600, 'Invalid request');
    const replies = (await Promise.all(body.map((one) => answer(one as Message)))).filter(Boolean);
    return replies.length ? replies : null;
}
