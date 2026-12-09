import { AiBadge } from '@/features/ai/ai-badge';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';

import { categoryArt, illustrationInk } from '@/features/catalog/category-art';
import { collectionLink } from '@/features/catalog/collections';
import {
    allWorkflowsLink,
    NAVIGATION_GROUPS,
    navigationGroupCount,
} from '@/features/catalog/navigation-groups';
import { ToolLink } from '@/features/catalog/tool-link';
import { cn } from '@/lib/utils';

const tile =
    'absolute grid h-8 min-w-9 place-items-center rounded-md border border-current/15 bg-white/95 px-1.5 font-mono text-xs font-semibold shadow-xs motion-safe:transition-[translate,rotate] motion-safe:duration-300 motion-safe:ease-out-quint dark:bg-zinc-900';

const shortcut =
    'flex min-h-8 items-center rounded-md border border-slate-200 px-2 py-1 text-xs leading-snug text-slate-700 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:text-slate-200 dark:hover:border-brand-500/30 dark:hover:bg-brand-500/10 dark:hover:text-brand-300';

export function HomeCategories() {
    return (
        <section id="tools" aria-labelledby="home-categories">
            <h2
                id="home-categories"
                className="text-base font-semibold tracking-tight text-slate-900 dark:text-white"
            >
                Browse by category
            </h2>
            <ul className="mt-3 grid gap-3 @xl/workspace:grid-cols-2 @4xl/workspace:grid-cols-3">
                {NAVIGATION_GROUPS.map((group) => {
                    const { id, collection, icon, items } = group;
                    const art = categoryArt[id];
                    const listId = `home-tools-${id}`;
                    const all = allWorkflowsLink(collection);
                    const headingClass = cn(
                        'group flex min-h-[72px] w-full items-center gap-2 rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-brand-500',
                        art?.color ??
                            'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
                    );
                    const heading = (
                        <>
                            <span className="min-w-0 flex-1">
                                <span className="block text-sm leading-snug font-semibold text-slate-950 group-hover:underline dark:text-white">
                                    {group.group}
                                </span>
                                <span className="mt-0.5 block text-xs font-medium tabular-nums">
                                    {navigationGroupCount(group)}{' '}
                                    {collection ? 'workflows' : 'tools'}
                                </span>
                            </span>
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'relative flex h-12 w-24 shrink-0 items-center justify-center',
                                    illustrationInk,
                                )}
                            >
                                {art ? (
                                    <>
                                        <span
                                            className={cn(
                                                tile,
                                                'top-1 left-0 -rotate-12 motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:-rotate-18 motion-safe:group-focus-visible:-translate-y-1 motion-safe:group-focus-visible:-rotate-18 motion-safe:group-aria-expanded:-translate-y-1 motion-safe:group-aria-expanded:-rotate-18',
                                            )}
                                        >
                                            {art.fragments[0]}
                                        </span>
                                        <span
                                            className={cn(
                                                tile,
                                                'right-0 bottom-1 rotate-8 motion-safe:delay-75 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:rotate-14 motion-safe:group-focus-visible:-translate-y-0.5 motion-safe:group-focus-visible:rotate-14 motion-safe:group-aria-expanded:-translate-y-0.5 motion-safe:group-aria-expanded:rotate-14',
                                            )}
                                        >
                                            {art.fragments[1]}
                                        </span>
                                    </>
                                ) : (
                                    <HugeiconsIcon icon={icon} size={24} />
                                )}
                            </span>
                            <span className="grid size-6 shrink-0 place-items-center rounded-full group-hover:bg-white/80 dark:group-hover:bg-white/10">
                                <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
                            </span>
                        </>
                    );
                    return (
                        <li
                            key={id}
                            className="min-w-0 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-white/10 dark:bg-zinc-900"
                        >
                            <Link {...collectionLink(collection)} className={headingClass}>
                                {heading}
                            </Link>
                            <ul id={listId} className="flex flex-wrap gap-1.5 px-1.5 pt-2 pb-1">
                                {items.map((tool) => (
                                    <li key={tool.name} className="min-w-0 max-w-full">
                                        <ToolLink tool={tool} className={cn(shortcut, 'gap-1.5')}>
                                            {tool.name}
                                            {tool.ai && collection !== 'ai' && <AiBadge />}
                                        </ToolLink>
                                    </li>
                                ))}
                                <li>
                                    <Link
                                        {...all.route}
                                        className={cn(
                                            shortcut,
                                            'font-medium text-brand-700 dark:text-brand-300',
                                        )}
                                    >
                                        {all.label}
                                    </Link>
                                </li>
                            </ul>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
