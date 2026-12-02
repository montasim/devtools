import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type ReactNode, useMemo, useRef, useState } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { NoMatches } from '@/features/json/components/result/states';
import { TASKS } from '@/features/json/tasks/registry';
import { useScrollSpy, useSectionJump } from '@/features/legal/hooks/use-scroll-spy';
import { cn } from '@/lib/utils';

import { TaskChips, tasksOf } from '../task-chips';
import { ToolLink } from '../tool-link';
import { CATALOG, type CatalogTool, TOOL_COUNT } from '../tools';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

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
 * /tools: every tool by category. A sticky category list beside the cards (it follows the scroll),
 * and one search over names, descriptions and task names.
 */
export function ToolsPage() {
    const mainRef = useRef<HTMLElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const [query, setQuery] = useState('');
    const words = useMemo(() => query.toLowerCase().trim().split(/\s+/).filter(Boolean), [query]);
    const groups = useMemo(
        () =>
            CATALOG.map((g) => ({
                ...g,
                id: slug(g.group),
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
    const activeId = useScrollSpy(mainRef, contentRef, groups[0]?.id ?? '');
    const onJump = useSectionJump(mainRef);

    return (
        // As in the tool pages: the scrollbar always has its 10px, taken out of the right padding,
        // so the content lines up with the header card on both sides
        <main
            id="main"
            ref={mainRef}
            className="min-h-0 flex-1 overflow-y-auto pointer-fine:[scrollbar-gutter:stable]"
        >
            <div data-enter-group className="px-6 py-6 sm:px-8 pointer-fine:sm:pr-[22px]">
                <header className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                            All tools
                        </h1>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            {TOOL_COUNT} tools in {CATALOG.length} categories. Free, and they run in
                            your browser.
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
                    <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
                        <nav
                            aria-label="Categories"
                            className="no-scrollbar sticky top-0 z-20 -mx-6 flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/95 px-6 py-2 sm:-mx-8 sm:px-8 backdrop-blur lg:top-6 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 dark:border-white/10 dark:bg-zinc-950/95 lg:dark:bg-transparent"
                        >
                            {groups.map((g) => {
                                const on =
                                    g.id ===
                                    (groups.some((x) => x.id === activeId)
                                        ? activeId
                                        : groups[0].id);
                                return (
                                    <a
                                        key={g.id}
                                        href={`#${g.id}`}
                                        onClick={(e) => onJump(e, g.id)}
                                        aria-current={on ? 'true' : undefined}
                                        className={cn(
                                            'flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap',
                                            on
                                                ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                                                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5',
                                        )}
                                    >
                                        <span className="flex-1">{g.group}</span>
                                        <span
                                            className={cn(
                                                'text-xs tabular-nums',
                                                on ? 'text-brand-600' : 'text-slate-400',
                                            )}
                                        >
                                            {g.items.length}
                                        </span>
                                    </a>
                                );
                            })}
                            {words.length > 0 && (
                                <p className="px-3 pt-2 text-xs text-slate-500 max-lg:hidden">
                                    {shown} of {TOOL_COUNT} tools
                                </p>
                            )}
                        </nav>

                        <div ref={contentRef} className="min-w-0 space-y-10">
                            {groups.map((g) => (
                                <section
                                    key={g.id}
                                    id={g.id}
                                    aria-labelledby={`${g.id}-title`}
                                    className="scroll-mt-16 lg:scroll-mt-6"
                                >
                                    <h2
                                        id={`${g.id}-title`}
                                        className="mb-3 flex items-baseline gap-2 text-sm font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-200"
                                    >
                                        {g.group}
                                        <span className="font-normal tracking-normal text-slate-400 normal-case tabular-nums">
                                            {g.items.length} tool{g.items.length === 1 ? '' : 's'}
                                        </span>
                                    </h2>
                                    <ul className="sec-cascade grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                                        {g.items.map((t) => (
                                            <ToolCard key={t.name} tool={t} words={words} />
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            <SiteFooter />
        </main>
    );
}
