import { ArrowDown01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { type KeyboardEvent, type ReactNode, useRef, useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { tasksOf } from '@/features/catalog/task-chips';
import { ToolLink } from '@/features/catalog/tool-link';
import { CATALOG, type CatalogTool, TOOL_COUNT } from '@/features/catalog/tools';
import { TASKS, taskLink } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import { useModKey } from './use-mod-key';

/** What the filter searches: the tool, its category, and the names of its tasks. */
const query = (t: CatalogTool, group: string) =>
    `${t.name} ${t.description} ${group} ${tasksOf(t)
        .map((k) => TASKS[k].label)
        .join(' ')}`.toLowerCase();
const groupOf = (name?: string) => CATALOG.find((g) => g.items.some((t) => t.name === name))?.group;
const LABEL =
    'mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500';

/** The text with every case-insensitive match of `q` marked. */
function marked(text: string, q: string): ReactNode {
    if (!q) return text;
    const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'));
    return parts.map((p, i) =>
        i % 2 ? (
            <mark key={i} className="rounded-sm bg-amber-100 text-inherit dark:bg-amber-500/30">
                {p}
            </mark>
        ) : (
            p
        ),
    );
}

/**
 * One tool in the site map: its name (opens the tool) over the list of its tasks (each opens that
 * task). A tool with a single page shows what it does instead.
 */
function ToolBlock({
    tool,
    current,
    q,
    onPick,
}: {
    tool: CatalogTool;
    current?: string;
    q: string;
    onPick: () => void;
}) {
    const here = tool.name === current;
    const tasks = tasksOf(tool);
    return (
        <div className="mb-5 break-inside-avoid">
            <ToolLink
                tool={tool}
                role="menuitem"
                data-menu-item
                aria-current={here ? 'page' : undefined}
                onClick={() => {
                    if (tool.route) onPick();
                }}
                className="group flex items-center gap-2.5 rounded-lg py-1 pr-2 text-sm font-semibold text-slate-900 outline-hidden hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500/40 aria-[current=page]:text-brand-700 dark:text-white dark:hover:text-brand-300 dark:aria-[current=page]:text-brand-300"
            >
                <span className="grid size-7 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-600 group-hover:bg-brand-50 group-hover:text-brand-600 group-aria-[current=page]:bg-brand-50 group-aria-[current=page]:text-brand-600 dark:bg-white/5 dark:text-slate-300 dark:group-hover:bg-brand-500/10 dark:group-hover:text-brand-400 dark:group-aria-[current=page]:bg-brand-500/10 dark:group-aria-[current=page]:text-brand-400">
                    <HugeiconsIcon icon={tool.icon} size={15} />
                </span>
                <span className="min-w-0 truncate">{marked(tool.name, q)}</span>
            </ToolLink>
            {tasks.length > 1 ? (
                <ul
                    aria-label={`${tool.name} tasks`}
                    className="mt-1 ml-3.5 border-l border-slate-200 pl-[21px] dark:border-white/10"
                >
                    {tasks.map((t) => (
                        <li key={t}>
                            <Link
                                {...taskLink(t)}
                                data-menu-item
                                title={TASKS[t].description}
                                onClick={onPick}
                                className="-ml-px block rounded-md px-2 py-1 text-[13px] text-slate-600 outline-hidden hover:bg-slate-100 hover:text-slate-900 focus-visible:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white dark:focus-visible:bg-white/5"
                            >
                                {marked(TASKS[t].label, q)}
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-0.5 ml-[38px] text-xs text-slate-500 dark:text-slate-400">
                    {marked(tool.description, q)}
                </p>
            )}
        </div>
    );
}

/**
 * "Tools ▾" in the header: categories on the left; on the right, that category's tools as a site
 * map, each tool's name over the list of its tasks (all of them, each a direct link). Typing filters
 * every category, task names included. ↑/↓ move through the links, Enter in the filter opens the
 * first match, Esc closes.
 */
export function ToolsMenu({
    current,
    className,
}: {
    current?: string;
    /** The trigger's look: the header passes its tab style. */
    className?: string;
}) {
    const mod = useModKey();
    const [open, setOpen] = useState(false);
    const [filter, setFilter] = useState('');
    const [group, setGroup] = useState(CATALOG[0].group);
    const inputRef = useRef<HTMLInputElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    const q = filter.trim().toLowerCase();
    const matches = q
        ? CATALOG.map((g) => ({
              group: g.group,
              items: g.items.filter((t) => query(t, g.group).includes(q)),
          })).filter((g) => g.items.length)
        : [];
    const shown = CATALOG.find((g) => g.group === group) ?? CATALOG[0];
    const count = matches.reduce((n, g) => n + g.items.length, 0);

    const onOpenChange = (on: boolean) => {
        setOpen(on);
        if (on) {
            setFilter('');
            setGroup(groupOf(current) ?? CATALOG[0].group);
        }
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const links = [
            ...(contentRef.current?.querySelectorAll<HTMLAnchorElement>('[data-menu-item]') ?? []),
        ];
        const active = document.activeElement;
        const i = links.findIndex((a) => a === active);
        if (e.key === 'Enter' && active === inputRef.current && links[0]) {
            e.preventDefault();
            links[0].click();
        }
        if (
            (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
            (i >= 0 || active === inputRef.current)
        ) {
            e.preventDefault();
            const next = e.key === 'ArrowDown' ? (i < 0 ? 0 : i + 1) : i - 1;
            if (next < 0) inputRef.current?.focus();
            else links[Math.min(next, links.length - 1)]?.focus();
        }
    };
    const close = () => setOpen(false);
    const block = (t: CatalogTool) => (
        <ToolBlock key={t.name} tool={t} current={current} q={q} onPick={close} />
    );

    return (
        <Popover open={open} onOpenChange={onOpenChange}>
            <PopoverTrigger aria-haspopup="true" title="Open a tool" className={className}>
                Tools
                <HugeiconsIcon icon={ArrowDown01Icon} size={12} className="text-slate-400" />
            </PopoverTrigger>
            <PopoverContent
                ref={contentRef}
                data-tools-menu
                role="menu"
                aria-label="All tools"
                sideOffset={8}
                align="center"
                collisionPadding={12}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    inputRef.current?.focus();
                }}
                onKeyDown={onKeyDown}
                className="flex w-[min(calc(100vw-1.5rem),960px)] flex-col overflow-hidden p-0"
            >
                <div className="border-b border-slate-200 p-2 dark:border-white/10">
                    <label className="relative block">
                        <span className="sr-only">Filter tools</span>
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={16}
                            className="absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            ref={inputRef}
                            type="search"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            placeholder={`Filter ${TOOL_COUNT} tools and their tasks…`}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-sm outline-hidden focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-white/5"
                        />
                    </label>
                </div>

                <div className="flex h-[min(66vh,440px)] min-h-0 flex-col sm:flex-row">
                    {!q && (
                        <nav
                            aria-label="Tool categories"
                            className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 p-2 sm:w-52 sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0 dark:border-white/10"
                        >
                            {CATALOG.map((g) => {
                                const on = g.group === shown.group;
                                return (
                                    <button
                                        key={g.group}
                                        type="button"
                                        aria-pressed={on}
                                        // The chosen category stays in view in the sideways row on phones
                                        ref={
                                            on
                                                ? (el) =>
                                                      el?.scrollIntoView({
                                                          block: 'nearest',
                                                          inline: 'nearest',
                                                      })
                                                : undefined
                                        }
                                        onClick={() => setGroup(g.group)}
                                        onMouseEnter={() => setGroup(g.group)}
                                        className={cn(
                                            'flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500/40',
                                            on
                                                ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                                                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5',
                                        )}
                                    >
                                        <HugeiconsIcon
                                            icon={g.items[0].icon}
                                            size={16}
                                            className="shrink-0"
                                        />
                                        <span className="flex-1">{g.group}</span>
                                        <span
                                            className={cn(
                                                'text-xs tabular-nums max-sm:hidden',
                                                on ? 'text-brand-600' : 'text-slate-400',
                                            )}
                                        >
                                            {g.items.length}
                                        </span>
                                    </button>
                                );
                            })}
                        </nav>
                    )}

                    {/* The site map: tools in balanced columns, each over its task list */}
                    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-5 pt-4 pb-1">
                        {q ? (
                            matches.length ? (
                                // One set of columns for every group, so a group with one match
                                // doesn't hold two empty columns open above the next group
                                <div className="gap-6 sm:columns-2 lg:columns-3">
                                    {matches.map((g) => (
                                        <section
                                            key={g.group}
                                            aria-label={g.group}
                                            className="contents"
                                        >
                                            {/* The label stays with its first tool, never alone at a column's foot */}
                                            <div className="break-inside-avoid">
                                                <p className={LABEL}>{g.group}</p>
                                                {block(g.items[0])}
                                            </div>
                                            {g.items.slice(1).map(block)}
                                        </section>
                                    ))}
                                </div>
                            ) : (
                                <div className="px-3 py-10 text-center">
                                    <span className="mx-auto grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                                        <HugeiconsIcon icon={Search01Icon} size={18} />
                                    </span>
                                    <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                                        No tools match “{filter.trim()}”
                                    </p>
                                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                        Try a shorter word, like “json” or “hash”.
                                    </p>
                                </div>
                            )
                        ) : (
                            <section
                                key={shown.group}
                                aria-label={shown.group}
                                className="sec-swap"
                            >
                                <p className={LABEL}>
                                    {shown.group} · {shown.items.length}
                                </p>
                                <div className="gap-6 sm:columns-2 lg:columns-3">
                                    {shown.items.map(block)}
                                </div>
                            </section>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2 border-t border-slate-200 px-3 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                    <span className="tabular-nums">
                        {q
                            ? `${count} of ${TOOL_COUNT} tools`
                            : `${TOOL_COUNT} tools in ${CATALOG.length} categories`}
                    </span>
                    <Link
                        to="/tools"
                        onClick={close}
                        className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                    >
                        Browse all
                    </Link>
                    <span className="ml-auto hidden sm:inline">
                        Search tools, tasks and your library with{' '}
                        <kbd className="rounded-sm border border-slate-200 bg-white px-1.5 text-[11px] font-medium dark:border-white/10 dark:bg-zinc-900">
                            {mod} K
                        </kbd>
                    </span>
                </div>
            </PopoverContent>
        </Popover>
    );
}
