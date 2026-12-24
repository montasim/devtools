import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const vite = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-check-api',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
});
const { mcpTools } = await vite.ssrLoadModule('/src/tools/mcp.ts');
const { MCP_GROUPS } = await vite.ssrLoadModule('/src/components/app-pages/mcp-tools.ts');
const { findTool } = await vite.ssrLoadModule('/src/lib/catalog.ts');

const listed = new Map();
const labels = new Map();
for (const [label, tools] of MCP_GROUPS)
    for (const [, title, detail, path] of tools) {
        listed.set(path, { label, title, detail });
        const group = path.split('/').at(-2);
        if (!labels.has(group)) labels.set(group, label);
    }

const groups = new Map(MCP_GROUPS.map(([label]) => [label, []]));
for (const [name, { tool }] of mcpTools()) {
    const path = `/api/v1/tools/${tool.api.group}/${tool.api.slug}`;
    const hit = findTool(tool.id);
    const known = listed.get(path);
    const label = known?.label ?? labels.get(tool.api.group) ?? hit?.group.label ?? 'Other';
    if (!groups.has(label)) groups.set(label, []);
    groups
        .get(label)
        .push([
            name,
            known?.title ?? hit?.tool.name ?? name,
            known?.detail ?? tool.description,
            path,
        ]);
}
const kept = [...groups].filter(([, tools]) => tools.length);
await writeFile(
    new URL('../src/components/app-pages/mcp-tools.ts', import.meta.url),
    `export type McpGroup = [string, [string, string, string, string][]];
export const MCP_GROUPS: McpGroup[] = ${JSON.stringify(kept)};
export const MCP_TOTAL = MCP_GROUPS.reduce((total, [, tools]) => total + tools.length, 0);
export const MCP_GROUP_COUNT = MCP_GROUPS.length;
`,
);
console.log(`${mcpTools().size} tools in ${kept.length} groups`);
await vite.close();
