import {
    AiChat02Icon,
    DashboardSquare01Icon,
    Key01Icon,
    PlugSocketIcon,
} from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { useHost } from '@/hooks/use-host';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { TOOLS, type ToolId } from '@/features/json/tasks/registry';
import { muted, SecretField } from '@/features/security/components/security-ui';
import { Chips } from '@/features/utilities/components/kit';
import { cn } from '@/lib/utils';

import { API_ENDPOINTS } from '../endpoints';
import { mcpToolName } from '../openapi';
import { CARD, Section } from './api-keys-page';
import { IconTile, McpArt, PageHero } from './page-art';

const CLIENTS = [
    { value: 'claude-code', label: 'Claude Code' },
    { value: 'claude-desktop', label: 'Claude Desktop' },
    { value: 'cursor', label: 'Cursor' },
    { value: 'vscode', label: 'VS Code' },
    { value: 'other', label: 'Other' },
] as const;
type Client = (typeof CLIENTS)[number]['value'];

const json = (v: unknown) => JSON.stringify(v, null, 2);

/** Where each client keeps its setup, and what goes there. */
function setup(client: Client, url: string, key: string): { where: string; code: string } {
    const auth = `Bearer ${key}`;
    switch (client) {
        case 'claude-code':
            return {
                where: 'Run this in a terminal:',
                code: `claude mcp add --transport http devtools ${url} --header "Authorization: ${auth}"`,
            };
        case 'claude-desktop':
            return {
                where: 'Settings → Developer → Edit config (claude_desktop_config.json), then restart Claude. Needs Node.js.',
                code: json({
                    mcpServers: {
                        devtools: {
                            command: 'npx',
                            args: ['-y', 'mcp-remote', url, '--header', 'Authorization:${AUTH}'],
                            env: { AUTH: auth },
                        },
                    },
                }),
            };
        case 'cursor':
            return {
                where: 'Add to ~/.cursor/mcp.json (or .cursor/mcp.json in a project):',
                code: json({ mcpServers: { devtools: { url, headers: { Authorization: auth } } } }),
            };
        case 'vscode':
            return {
                where: 'Add to .vscode/mcp.json in your project:',
                code: json({
                    servers: { devtools: { type: 'http', url, headers: { Authorization: auth } } },
                }),
            };
        case 'other':
            return {
                where: 'Any client that speaks Streamable HTTP: this address, with your key in the Authorization header. To check the key works:',
                code: `curl ${url} \\\n  -H "Authorization: ${auth}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
            };
    }
}

const GROUPS = (Object.keys(API_ENDPOINTS) as ToolId[]).map((tool) => ({
    tool,
    names: (API_ENDPOINTS[tool] ?? []).map((e) => ({
        name: mcpToolName(tool, e.slug),
        summary: e.summary,
    })),
}));
const COUNT = GROUPS.reduce((n, g) => n + g.names.length, 0);

/** /mcp — connect an AI assistant to every tool through the MCP server, with an API key. */
export function McpPage() {
    // The address this site is served from (known only in the browser)
    const origin = useHost() ? window.location.origin : 'https://devtools.example';
    const url = `${origin}/api/mcp`;
    // Only fills the snippets in; never saved or sent anywhere
    const [key, setKey] = useState('');
    const [client, setClient] = useState<Client>('claude-code');
    const { where, code } = setup(client, url, key.trim() || 'dtk_YOUR_KEY');

    return (
        <main
            id="main"
            className="min-h-0 flex-1 overflow-y-auto pointer-fine:[scrollbar-gutter:stable]"
        >
            <div data-enter-group className="px-6 py-6 sm:px-8 pointer-fine:sm:pr-[22px]">
                <PageHero
                    title="MCP server"
                    lede={`Let your AI assistant use every DevTools tool: ${COUNT} MCP tools covering all ${GROUPS.length} tools on the site, the same as the pages and the REST API. It needs your API key.`}
                    steps={[
                        { icon: Key01Icon, label: 'Get an API key' },
                        { icon: PlugSocketIcon, label: 'Add the server' },
                        { icon: AiChat02Icon, label: 'Ask your assistant' },
                    ]}
                    art={<McpArt />}
                />
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    <Section title="1. Your API key" icon={Key01Icon}>
                        <p className={muted}>
                            The MCP server uses the same key as the REST API, with the same limit
                            (300 calls a minute).{' '}
                            <Link
                                to="/api-keys"
                                className="text-brand-700 hover:underline dark:text-brand-300"
                            >
                                Get a free key
                            </Link>{' '}
                            if you don’t have one.
                        </p>
                        <SecretField
                            label="API key"
                            value={key}
                            onChange={setKey}
                            placeholder="dtk_… (fills in the setup; not saved)"
                        />
                        <p className={muted}>
                            The key stays on this page: it only fills in the setup, and is never
                            saved or sent.
                        </p>
                    </Section>
                    <Section title="2. Connect your assistant" icon={PlugSocketIcon}>
                        <Chips label="Client" items={CLIENTS} value={client} onChange={setClient} />
                        <div className="grid gap-2">
                            <p className={muted}>{where}</p>
                            <div className="relative rounded-lg border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5">
                                <CopyChip
                                    text={code}
                                    what="Setup"
                                    className="absolute top-2 right-2"
                                />
                                <pre className="p-3 pr-24 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                                    {code}
                                </pre>
                            </div>
                            <p className={muted}>
                                Server address: <code className="font-mono break-all">{url}</code>
                            </p>
                        </div>
                    </Section>
                </div>
                <section className={cn(CARD, 'mt-3')}>
                    <header className="flex min-h-11 items-center gap-2.5 border-b border-slate-200 px-4 dark:border-white/10">
                        <IconTile icon={DashboardSquare01Icon} />
                        <h2 className="text-sm font-semibold">Tools ({COUNT})</h2>
                    </header>
                    <div className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
                        {GROUPS.map((g) => (
                            <div key={g.tool} className="grid content-start gap-1">
                                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                                    {TOOLS[g.tool].name}
                                </h3>
                                <ul className="grid gap-0.5">
                                    {g.names.map((n) => (
                                        <li key={n.name} className="text-sm" title={n.summary}>
                                            <code className="font-mono text-xs text-brand-700 dark:text-brand-300">
                                                {n.name}
                                            </code>{' '}
                                            <span className="text-slate-500 dark:text-slate-400">
                                                {n.summary}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
            <SiteFooter />
        </main>
    );
}
