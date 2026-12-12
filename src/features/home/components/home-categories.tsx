import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';

import { categoryArt } from '@/features/catalog/category-art';
import { collectionLink } from '@/features/catalog/collections';
import { NAVIGATION_GROUPS, navigationGroupCount } from '@/features/catalog/navigation-groups';
import { TOOL_COUNT } from '@/features/catalog/tools';
import { cn } from '@/lib/utils';
import { openSearch } from '@/stores/ui-store';

/** Explore: a compact tile per group, with its count and best-known tools. */
export function HomeCategories() {
    return (
        <section id="tools" aria-labelledby="home-categories" data-enter>
            <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2
                    id="home-categories"
                    className="text-[15px] font-semibold tracking-tight text-ink"
                >
                    Explore
                </h2>
                <button
                    type="button"
                    onClick={openSearch}
                    className="inline-flex items-center gap-1 text-[13px] text-subtle hover:text-ink"
                >
                    {TOOL_COUNT} tools in {NAVIGATION_GROUPS.length} groups
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </button>
            </div>
            <ul className="sec-cascade grid grid-cols-2 gap-3 @3xl/workspace:grid-cols-3 @5xl/workspace:grid-cols-4">
                {NAVIGATION_GROUPS.map((group) => (
                    <li key={group.id} className="min-w-0">
                        <Link
                            {...collectionLink(group.collection)}
                            className="group grid h-full content-start gap-1 rounded-xl border border-line bg-surface p-3.5 hover:border-line-strong focus-visible:outline-2 focus-visible:outline-brand"
                        >
                            <span
                                data-group-tint
                                className={cn(
                                    'nudge mb-1.5 grid size-9 place-items-center rounded-lg',
                                    categoryArt[group.id]?.color ?? 'bg-surface-2 text-subtle',
                                )}
                            >
                                <HugeiconsIcon icon={group.icon} size={18} />
                            </span>
                            <span className="text-sm font-semibold text-ink group-hover:underline">
                                {group.group}
                            </span>
                            <span className="text-xs text-subtle tabular-nums">
                                {navigationGroupCount(group)} tools
                            </span>
                            <span className="line-clamp-2 text-xs text-subtle">
                                {group.items
                                    .slice(0, 3)
                                    .map((tool) => tool.name)
                                    .join(' · ')}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
