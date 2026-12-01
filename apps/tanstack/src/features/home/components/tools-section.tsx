import { LinkSquare01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { ToolLink } from '@/features/catalog/tool-link';
import { CATALOG, type CatalogTool } from '@/features/catalog/tools';

/** Words a card is found by: its name, description and group. */
const haystack = (t: CatalogTool, group: string) =>
    `${t.name} ${t.description} ${group}`.toLowerCase();

function ToolCard({ tool }: { tool: CatalogTool }) {
    return (
        <ToolLink
            tool={tool}
            data-tool={tool.name}
            className="group flex h-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-300 hover:shadow-soft focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:bg-zinc-900 dark:hover:border-brand-500/40"
        >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 group-hover:bg-brand-50 group-hover:text-brand-600 dark:bg-white/5 dark:text-slate-300 dark:group-hover:bg-brand-500/10 dark:group-hover:text-brand-400">
                <HugeiconsIcon
                    icon={tool.icon}
                    size={18}
                    className={tool.icon === LinkSquare01Icon ? 'hint-link' : undefined}
                />
            </span>
            <span className="min-w-0">
                <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    {tool.name}
                    {tool.route && (
                        <span className="rounded-full bg-brand-50 px-1.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30">
                            Try it
                        </span>
                    )}
                </span>
                <span className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">
                    {tool.description}
                </span>
            </span>
        </ToolLink>
    );
}

/** All tools, grouped, with a filter: every typed word must match a tool's name, description or group. */
export function ToolsSection() {
    const [query, setQuery] = useState('');
    const words = useMemo(() => query.toLowerCase().trim().split(/\s+/).filter(Boolean), [query]);
    const matches = (t: CatalogTool, group: string) =>
        words.every((w) => haystack(t, group).includes(w));
    const shown = CATALOG.reduce(
        (n, g) => n + g.items.filter((t) => matches(t, g.group)).length,
        0,
    );

    return (
        <section id="tools" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-10 sm:px-6">
            <div
                data-reveal
                className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
            >
                <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                        All tools
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Grouped by what you are working on.
                    </p>
                </div>
                <label className="relative w-full sm:w-72">
                    <span className="sr-only">Filter tools</span>
                    <HugeiconsIcon
                        icon={Search01Icon}
                        size={16}
                        className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                    />
                    <input
                        id="tool-filter"
                        type="search"
                        placeholder="Filter tools"
                        autoComplete="off"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-hidden dark:border-white/10 dark:bg-zinc-900"
                    />
                </label>
            </div>
            <div id="tool-groups" className="mt-6 flex flex-col gap-8">
                {CATALOG.map((g) => {
                    const n = g.items.filter((t) => matches(t, g.group)).length;
                    return (
                        <div key={g.group} data-group data-reveal hidden={!n}>
                            <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                {g.group}
                                <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-medium tracking-normal normal-case dark:bg-white/10">
                                    {g.items.length}
                                </span>
                            </h3>
                            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                {g.items.map((t) => (
                                    <li key={t.name} data-reveal hidden={!matches(t, g.group)}>
                                        <ToolCard tool={t} />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    );
                })}
            </div>
            <div
                id="tool-empty"
                hidden={shown > 0}
                className="mt-6 rounded-xl border border-dashed border-slate-300 px-4 py-12 text-center dark:border-white/15"
            >
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                    <HugeiconsIcon icon={Search01Icon} size={22} />
                </span>
                <p className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                    No tools match
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Try a shorter word, like “json”, “base64” or “hash”.
                </p>
            </div>
        </section>
    );
}
