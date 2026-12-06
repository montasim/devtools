import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type ReactNode, useMemo, useState } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { NoMatches } from '@/features/json/components/result/states';
import { TASKS } from '@/features/json/tasks/registry';

import { TaskChips, tasksOf } from '../task-chips';
import { ToolLink } from '../tool-link';
import { CATALOG, catalogGroupId, type CatalogTool, TOOL_COUNT } from '../tools';

/** The text with every case-insensitive match of the search words marked. */
function marked(text: string, words: string[]): ReactNode {
    if (!words.length) return text;
    const re = new RegExp(
        `(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
        'ig',
    );
    return text.split(re).map((p, i) =>
        i % 2 ? (
            <mark key={i} className="rounded-sm bg-amber-100 text-inherit dark:bg-amber-500/30">
                {p}
            </mark>
        ) : (
            p
        ),
    );
}

/** A tool: icon, name and what it does, then links straight to its tasks. */
function ToolCard({ tool, words }: { tool: CatalogTool; words: string[] }) {
    const tasks = tasksOf(tool);
    // While searching, tasks that match come first, so "minify" shows Minify on every card
    const ordered = words.length
        ? [
              ...tasks.filter((t) => words.some((w) => TASKS[t].label.toLowerCase().includes(w))),
              ...tasks.filter((t) => !words.some((w) => TASKS[t].label.toLowerCase().includes(w))),
          ]
        : tasks;
    return (
        <li className="sec-row group relative flex flex-col rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-brand-300 hover:shadow-soft dark:border-white/10 dark:bg-zinc-900 dark:hover:border-brand-500/40">
            <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 group-hover:bg-brand-50 group-hover:text-brand-600 dark:bg-white/5 dark:text-slate-300 dark:group-hover:bg-brand-500/10 dark:group-hover:text-brand-400">
                    <HugeiconsIcon icon={tool.icon} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2">
                        {/* The whole card opens the tool; the task links below sit above it */}
                        <ToolLink
                            tool={tool}
                            className="font-semibold text-slate-900 outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-brand-500 dark:text-white"
                        >
                            {marked(tool.name, words)}
                        </ToolLink>
                        {tasks.length > 1 && (
                            <span className="text-xs text-slate-400 tabular-nums">
                                {tasks.length} tasks
                            </span>
                        )}
                    </p>
                    <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                        {marked(tool.description, words)}
                    </p>
                </div>
            </div>
            {tasks.length > 1 && (
                <TaskChips
                    tasks={ordered}
                    toolName={tool.name}
                    label={(t) => marked(TASKS[t].label, words)}
                    className="mt-3"
                />
            )}
        </li>
    );
}

/**
 * /tools: every tool, with search over names, descriptions and tasks.
 */
export function ToolsPage() {
    const [query, setQuery] = useState('');
    const words = useMemo(() => query.toLowerCase().trim().split(/\s+/).filter(Boolean), [query]);
    const groups = useMemo(
        () =>
            CATALOG.map((g) => ({
                ...g,
                id: catalogGroupId(g.group),
                icon: g.items[0].icon,
                items: g.items.filter((t) => {
                    const hay = `${t.name} ${t.description} ${g.group} ${tasksOf(t)
                        .map((x) => TASKS[x].label)
                        .join(' ')}`.toLowerCase();
                    return words.every((w) => hay.includes(w));
                }),
            })).filter((g) => g.items.length),
        [words],
    );
    const shown = groups.reduce((n, g) => n + g.items.length, 0);

    return (
        // As in the tool pages: the scrollbar always has its 10px, taken out of the right padding,
        // so the content lines up with the header card on both sides
        <main
            id="main"
            className="min-h-0 flex-1 overflow-y-auto pointer-fine:[scrollbar-gutter:stable]"
        >
            <div data-enter-group className="px-6 py-6 sm:px-8 pointer-fine:sm:pr-[22px]">
                <header className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                            All tools
                        </h1>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            {words.length
                                ? `${shown} of ${TOOL_COUNT} tools`
                                : `${TOOL_COUNT} tools in ${CATALOG.length} categories`}
                        </p>
                    </div>
                    <label className="relative w-full sm:max-w-sm">
                        <span className="sr-only">Search tools and tasks</span>
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={16}
                            className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search tools and tasks, e.g. minify, uuid, cron"
                            className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm outline-hidden focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-zinc-900"
                        />
                    </label>
                </header>

                {!groups.length ? (
                    <div className="rounded-xl border border-dashed border-slate-300 py-6 dark:border-white/15">
                        <NoMatches title={`No tools match “${query.trim()}”`}>
                            Try a shorter word, or a task such as “format”, “hash” or “convert”.
                        </NoMatches>
                    </div>
                ) : (
                    <div className="min-w-0 space-y-10">
                        {groups.map((g) => (
                            <section
                                key={g.id}
                                id={g.id}
                                aria-labelledby={`${g.id}-title`}
                                className="scroll-mt-6"
                            >
                                <h2
                                    id={`${g.id}-title`}
                                    className="mb-3 flex flex-wrap items-center gap-2 text-base font-semibold text-slate-900 dark:text-white"
                                >
                                    <HugeiconsIcon
                                        icon={g.icon}
                                        size={17}
                                        className="shrink-0 text-brand-700 dark:text-brand-400"
                                    />
                                    {g.group}
                                    <span className="text-xs font-normal text-slate-500 tabular-nums dark:text-slate-400">
                                        {g.items.length} tool{g.items.length === 1 ? '' : 's'}
                                    </span>
                                </h2>
                                <ul className="sec-cascade grid gap-3 @xl/workspace:grid-cols-2 @5xl/workspace:grid-cols-3 @7xl/workspace:grid-cols-4">
                                    {g.items.map((t) => (
                                        <ToolCard key={t.name} tool={t} words={words} />
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>
                )}
            </div>
            <SiteFooter />
        </main>
    );
}
