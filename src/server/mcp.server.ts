import { runEndpoint, type Endpoint } from '@/features/api/endpoint';
import { API_ENDPOINTS } from '@/features/api/endpoints';
import { mcpToolName, requestSchema } from '@/features/api/openapi';
import { TOOLS, type ToolId } from '@/features/json/tasks/registry';

/**
 * The MCP server (Streamable HTTP, stateless JSON replies): every REST endpoint as an MCP tool,
 * named like its OpenAPI operationId (json_format). Same engine, same API key, same rate limit.
 */

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

interface McpTool {
    name: string;
    endpoint: Endpoint;
    definition: object;
}

export const MCP_TOOLS: McpTool[] = (Object.keys(API_ENDPOINTS) as ToolId[]).flatMap((tool) =>
    (API_ENDPOINTS[tool] ?? []).map((endpoint) => {
        const name = mcpToolName(tool, endpoint.slug);
        return {
            name,
            endpoint,
            definition: {
                name,
                title: `${TOOLS[tool].name}: ${endpoint.summary}`,
                description: `${endpoint.summary}. ${endpoint.description}`,
                inputSchema: requestSchema(endpoint),
            },
        };
    }),
);
const BY_NAME = new Map(MCP_TOOLS.map((t) => [t.name, t]));

type Id = string | number | null;
interface Message {
    jsonrpc?: string;
    id?: Id;
    method?: string;
    params?: Record<string, unknown>;
}

const result = (id: Id, value: unknown) => ({ jsonrpc: '2.0', id, result: value });
const error = (id: Id, code: number, message: string) => ({
    jsonrpc: '2.0',
    id,
    error: { code, message },
});

async function callTool(params: Record<string, unknown> = {}) {
    const tool = BY_NAME.get(String(params.name));
    if (!tool) return null;
    await tool.endpoint.ready?.();
    const out = await runEndpoint(tool.endpoint, params.arguments ?? {});
    // Validate: unreadable input is the answer, not a failed call
    if (out.result)
        return {
            content: [{ type: 'text', text: JSON.stringify(out.result, null, 2) }],
            structuredContent: out.result,
        };
    if (out.ok) return null; // unreachable: a run that worked always has a result
    const { status: _status, code, message, ...where } = out.error;
    return {
        isError: true,
        content: [{ type: 'text', text: JSON.stringify({ code, message, ...where }) }],
    };
}

/** One JSON-RPC message: its reply, or null for a notification. */
async function handle(m: Message): Promise<object | null> {
    if (m?.jsonrpc !== '2.0' || typeof m.method !== 'string')
        return error(m?.id ?? null, -32600, 'Invalid request');
    if (m.id === undefined) return null; // notifications/initialized and the like
    const id = m.id;
    switch (m.method) {
        case 'initialize': {
            const asked = String(m.params?.protocolVersion ?? '');
            return result(id, {
                protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
                capabilities: { tools: { listChanged: false } },
                serverInfo: { name: 'devtools', title: 'DevTools', version: '1.0.0' },
                instructions:
                    'Every DevTools page as a tool: format, convert, validate and compare JSON, XML, YAML, CSV and SQL; encode and decode; hashes, passwords and keys; IDs, QR codes and cron; DNS, IP, headers and HTTP requests; text, regex, CSS and HTML; time, units and colors; reference tables. Tool names are <tool>_<task>. Each takes { input, options } (Compare: { a, b, options }); see each schema.',
            });
        }
        case 'ping':
            return result(id, {});
        case 'tools/list':
            return result(id, { tools: MCP_TOOLS.map((t) => t.definition) });
        case 'tools/call': {
            try {
                const out = await callTool(m.params);
                return out
                    ? result(id, out)
                    : error(id, -32602, `Unknown tool: ${String(m.params?.name)}`);
            } catch (e) {
                return result(id, {
                    isError: true,
                    content: [{ type: 'text', text: (e as Error).message }],
                });
            }
        }
        case 'resources/list':
            return result(id, { resources: [] });
        case 'prompts/list':
            return result(id, { prompts: [] });
        default:
            return error(id, -32601, `Method not found: ${m.method}`);
    }
}

/** A POST body (one message or a batch): the reply body, or null when nothing needs one. */
export async function mcpReply(body: unknown): Promise<object | null> {
    if (Array.isArray(body)) {
        const replies = (await Promise.all(body.map((m) => handle(m as Message)))).filter(
            (r) => r !== null,
        );
        return replies.length ? replies : null;
    }
    return handle(body as Message);
}
