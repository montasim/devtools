import {
    AiChat02Icon,
    DashboardSquare01Icon,
    Key01Icon,
    PlugSocketIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { useHost } from '@/hooks/use-host';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { TOOLS, type ToolId } from '@/features/json/tasks/registry';
import { muted, SecretField } from '@/features/security/components/security-ui';
import { Chips, TextBox } from '@/features/utilities/components/kit';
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
const searchWords = (value: string) =>
    value
        .toLowerCase()
        .split(/[\s_-]+/)
        .filter(Boolean);

/** /mcp — connect an AI assistant to every tool through the MCP server, with an API key. */
export function McpPage() {
    // The address this site is served from (known only in the browser)
    const origin = useHost() ? window.location.origin : 'https://devtools.example';
    const url = `${origin}/api/mcp`;
    // Only fills the snippets in; never saved or sent anywhere
    const [key, setKey] = useState('');
    const [client, setClient] = useState<Client>('claude-code');
    const [search, setSearch] = useState('');
    const { where, code } = setup(client, url, key.trim() || 'dtk_YOUR_KEY');
    const words = searchWords(search);
    const groups = words.length
        ? GROUPS.map((group) => ({
              ...group,
              names: group.names.filter(({ name, summary }) => {
                  const text = searchWords(`${TOOLS[group.tool].name} ${name} ${summary}`).join(
                      ' ',
                  );
                  return words.every((word) => text.includes(word));
              }),
          })).filter((group) => group.names.length)
        : GROUPS;
    const shown = groups.reduce((count, group) => count + group.names.length, 0);

    return (
        <main id="main" className="ws-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
            <div data-enter-group>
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
                <div className="grid grid-cols-1 gap-3 @5xl/workspace:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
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
                <section aria-labelledby="mcp-tools" className={cn(CARD, 'mt-3')}>
                    <header className="flex min-h-11 flex-wrap items-center gap-2.5 border-b border-slate-200 px-4 py-[5px] dark:border-white/10">
                        <div className="flex shrink-0 items-center gap-2.5">
                            <IconTile icon={DashboardSquare01Icon} />
                            <h2 id="mcp-tools" className="text-sm font-semibold">
                                Tools{' '}
                                <span aria-live="polite">
                                    ({words.length ? `${shown} of ${COUNT}` : COUNT})
                                </span>
                            </h2>
                        </div>
                        <TextBox
                            label="Search MCP tools"
                            icon={Search01Icon}
                            type="search"
                            value={search}
                            onChange={setSearch}
                            placeholder="Search MCP tools"
                            className="ml-auto max-w-64 basis-36 sm:w-64 sm:flex-none"
                        />
                    </header>
                    {groups.length ? (
                        <div className="grid gap-x-6 gap-y-4 p-4 @2xl/workspace:grid-cols-2 @6xl/workspace:grid-cols-3">
                            {groups.map((g) => (
                                <div key={g.tool} className="grid content-start gap-1">
                                    <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                                        {TOOLS[g.tool].name}
                                    </h3>
                                    <ul className="grid gap-0.5">
                                        {g.names.map((n) => (
                                            <li key={n.name} className="text-sm" title={n.summary}>
                                                <code className="font-mono text-xs wrap-anywhere text-brand-700 dark:text-brand-300">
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
                    ) : (
                        <NoMatches title="No matching tools">
                            Try a tool name or action, such as JSON, format, or checksum.
                        </NoMatches>
                    )}
                </section>
            </div>
            <SiteFooter compact className="mt-6 px-0 pb-0 sm:px-0" />
        </main>
    );
}
