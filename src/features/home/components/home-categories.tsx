import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { ToolLink } from '@/features/catalog/tool-link';
import { CATALOG, catalogGroupId } from '@/features/catalog/tools';
import { cn } from '@/lib/utils';

const categoryArt: Record<string, { color: string; fragments: [string, string] }> = {
    'data-formats': {
        color: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
        fragments: ['{ }', 'CSV'],
    },
    'encode-decode': {
        color: 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
        fragments: ['%20', '&amp;'],
    },
    security: {
        color: 'bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
        fragments: ['#', '••••'],
    },
    generators: {
        color: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
        fragments: ['✧', 'UUID'],
    },
    'web-network': {
        color: 'bg-cyan-50 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200',
        fragments: ['GET', '200'],
    },
    'code-text': {
        color: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
        fragments: ['</>', 'Aa'],
    },
    'convert-time': {
        color: 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200',
        fragments: ['12:00', 'UTC'],
    },
    reference: {
        color: 'bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
        fragments: ['i', 'MIME'],
    },
    email: {
        color: 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
        fragments: ['@', '✉'],
    },
};

const tile =
    'absolute grid h-8 min-w-9 place-items-center rounded-md border border-current/15 bg-white/95 px-1.5 font-mono text-xs font-semibold shadow-xs motion-safe:transition-[translate,rotate] motion-safe:duration-300 motion-safe:ease-out-quint dark:bg-zinc-900';

export function HomeCategories() {
    const [openGroup, setOpenGroup] = useState<string>();

    return (
        <section id="tools" aria-labelledby="home-categories">
            <h2
                id="home-categories"
                className="text-base font-semibold tracking-tight text-slate-900 dark:text-white"
            >
                Browse by category
            </h2>
            <ul className="mt-3 grid gap-3 @xl/workspace:grid-cols-2 @4xl/workspace:grid-cols-3">
                {CATALOG.map(({ group, items }) => {
                    const id = catalogGroupId(group);
                    const art = categoryArt[id];
                    const open = openGroup === id;
                    const listId = `home-tools-${id}`;
                    return (
                        <li
                            key={id}
                            className="min-w-0 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-white/10 dark:bg-zinc-900"
                        >
                            <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={listId}
                                onClick={() => setOpenGroup(open ? undefined : id)}
                                className={`group flex min-h-[72px] w-full items-center gap-2 rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-brand-500 ${art?.color ?? 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}
                            >
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm leading-snug font-semibold text-slate-950 group-hover:underline dark:text-white">
                                        {group}
                                    </span>
                                    <span className="mt-0.5 block text-xs font-medium tabular-nums">
                                        {items.length} tools
                                    </span>
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="relative flex h-12 w-24 shrink-0 items-center justify-center"
                                >
                                    {art ? (
                                        <>
                                            <span
                                                className={`${tile} top-1 left-0 -rotate-12 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:-rotate-18 motion-safe:group-focus-visible:-translate-y-1 motion-safe:group-focus-visible:-rotate-18 motion-safe:group-aria-expanded:-translate-y-1 motion-safe:group-aria-expanded:-rotate-18`}
                                            >
                                                {art.fragments[0]}
                                            </span>
                                            <span
                                                className={`${tile} right-0 bottom-1 rotate-8 motion-safe:delay-75 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:rotate-14 motion-safe:group-focus-visible:translate-x-0.5 motion-safe:group-focus-visible:-translate-y-0.5 motion-safe:group-focus-visible:rotate-14 motion-safe:group-aria-expanded:translate-x-0.5 motion-safe:group-aria-expanded:-translate-y-0.5 motion-safe:group-aria-expanded:rotate-14`}
                                            >
                                                {art.fragments[1]}
                                            </span>
                                        </>
                                    ) : (
                                        <HugeiconsIcon icon={items[0].icon} size={24} />
                                    )}
                                </span>
                                <span className="grid size-6 shrink-0 place-items-center rounded-full group-hover:bg-white/80 dark:group-hover:bg-white/10">
                                    <HugeiconsIcon
                                        icon={ArrowDown01Icon}
                                        size={15}
                                        className={cn(open && 'rotate-180')}
                                    />
                                </span>
                            </button>
                            <ul id={listId} className="flex flex-wrap gap-1.5 px-1.5 pt-2 pb-1">
                                {(open ? items : items.slice(0, 3)).map((tool) => (
                                    <li key={tool.name} className="min-w-0 max-w-full">
                                        <ToolLink
                                            tool={tool}
                                            className="flex min-h-8 items-center rounded-md border border-slate-200 px-2 py-1 text-xs leading-snug text-slate-700 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:text-slate-200 dark:hover:border-brand-500/30 dark:hover:bg-brand-500/10 dark:hover:text-brand-300"
                                        >
                                            {tool.name}
                                        </ToolLink>
                                    </li>
                                ))}
                            </ul>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
