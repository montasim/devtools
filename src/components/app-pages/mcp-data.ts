import {
    ClaudeIcon,
    CommandLineIcon,
    CursorMagicSelection02Icon,
    PuzzleIcon,
    VisualStudioCodeIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import { type McpGroup, MCP_GROUPS } from '@/components/app-pages/mcp-tools';
import { groupIcon, matchTools } from '@/lib/catalog';
import { ART_HUES } from '@/lib/tool-art';
import { formatProblem } from '@/lib/field-rules';

export const KEY_HINT = 'dtk_…';

export type McpClient = {
    id: string;
    name: string;
    icon: IconSvgElement;
    hue: string;
    kind: string;
    where: string;
    file?: string;
    snippet: (key: string, url: string) => string[];
};

const serverJson = (key: string, url: string, top: string, extra: string[] = []) => [
    '{',
    `  "${top}": {`,
    '    "devtools": {',
    ...extra,
    `      "url": "${url}",`,
    `      "headers": { "Authorization": "Bearer ${key}" }`,
    '    }',
    '  }',
    '}',
];

export const MCP_CLIENTS: McpClient[] = [
    {
        id: 'claude-code',
        name: 'Claude Code',
        icon: CommandLineIcon,
        hue: ART_HUES.orange,
        kind: 'One command',
        where: 'Run this in your project’s terminal. Claude Code picks it up at once.',
        snippet: (key, url) => [
            'claude mcp add --transport http devtools \\',
            `  ${url} \\`,
            `  --header "Authorization: Bearer ${key}"`,
        ],
    },
    {
        id: 'claude-desktop',
        name: 'Claude Desktop',
        icon: ClaudeIcon,
        hue: ART_HUES.brown,
        kind: 'Config file',
        where: 'Settings → Developer → Edit config, paste this, then restart Claude.',
        file: 'claude_desktop_config.json',
        snippet: (key, url) => serverJson(key, url, 'mcpServers'),
    },
    {
        id: 'cursor',
        name: 'Cursor',
        icon: CursorMagicSelection02Icon,
        hue: ART_HUES.slate,
        kind: 'Config file',
        where: 'Cursor Settings → MCP → Add new server, or paste this into the file.',
        file: '~/.cursor/mcp.json',
        snippet: (key, url) => serverJson(key, url, 'mcpServers'),
    },
    {
        id: 'vscode',
        name: 'VS Code',
        icon: VisualStudioCodeIcon,
        hue: ART_HUES.sky,
        kind: 'Workspace file',
        where: 'Paste this into the file, then press Start above the server in Copilot Chat.',
        file: '.vscode/mcp.json',
        snippet: (key, url) => serverJson(key, url, 'servers', ['      "type": "http",']),
    },
    {
        id: 'other',
        name: 'Other',
        icon: PuzzleIcon,
        hue: ART_HUES.violet,
        kind: 'URL and header',
        where: 'Any assistant that speaks MCP over HTTP: give it this address and header.',
        snippet: (key, url) => [`URL     ${url}`, `Header  Authorization: Bearer ${key}`],
    },
];

const PALETTE = Object.values(ART_HUES);

const hashHue = (name: string) =>
    PALETTE[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % PALETTE.length] ??
    ART_HUES.green;

const lookFor = ([name, tools]: McpGroup) => {
    const hit = [name, ...tools.slice(0, 3).map((tool) => tool[1]), ...name.split(' ')]
        .map((words) => matchTools(words, 1)[0])
        .find(Boolean);
    return hit
        ? { hue: GROUP_HUES[hit.group.id] ?? hashHue(name), icon: groupIcon(hit.group.id) }
        : { hue: hashHue(name), icon: groupIcon('utilities') };
};

export const MCP_LOOKS = new Map(MCP_GROUPS.map((group) => [group[0], lookFor(group)]));

export const mcpLook = (name: string) =>
    MCP_LOOKS.get(name) ?? { hue: ART_HUES.green, icon: groupIcon('utilities') };

export function matchingGroups(query: string): McpGroup[] {
    const wanted = query.trim().toLowerCase();
    if (!wanted) return MCP_GROUPS;
    return MCP_GROUPS.map(
        ([name, tools]) =>
            [
                name,
                tools.filter((tool) => `${name} ${tool.join(' ')}`.toLowerCase().includes(wanted)),
            ] as McpGroup,
    ).filter(([, tools]) => tools.length > 0);
}

export type McpCheck = 'idle' | 'checking' | 'ok' | 'no-key' | 'bad-key' | 'refused' | 'down';

export function checkKey(key: string): McpCheck {
    const trimmed = key.trim();
    if (!trimmed) return 'no-key';
    return formatProblem('apiKey', trimmed) ? 'bad-key' : 'ok';
}

export async function checkServer(key: string): Promise<McpCheck> {
    const typed = checkKey(key);
    if (typed !== 'ok') return typed;
    try {
        const answer = await fetch('/api/mcp', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${key.trim()}`,
                'Content-Type': 'application/json',
                Accept: 'application/json, text/event-stream',
            },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
        });
        if (answer.status === 401) return 'refused';
        const { result } = (await answer.json()) as { result?: { tools?: unknown[] } };
        return result?.tools?.length ? 'ok' : 'down';
    } catch {
        return 'down';
    }
}

console.assert(
    checkKey('') === 'no-key' &&
        checkKey('abc') === 'bad-key' &&
        checkKey('dtk_live_1234abcd') === 'ok',
    'only dtk_ keys pass the connection check',
);
