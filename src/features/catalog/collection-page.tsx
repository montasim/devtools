import {
    ArrowRight01Icon,
    GridViewIcon,
    ListViewIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';

import { Segmented } from '@/components/ui/segmented';
import { AiBadge } from '@/features/ai/ai-badge';
import { isAiTask } from '@/features/ai/ai-tasks';
import { NoMatches } from '@/features/json/components/result/states';
import { taskLink } from '@/features/json/tasks/registry';
import { TextBox } from '@/features/utilities/components/kit';
import { openSearchFor } from '@/stores/ui-store';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { WorkflowArt, workflowPalettes } from './collection-art';
import { COLLECTIONS, collectionTools, type CollectionId } from './collections';
import { MODE_NAMES, TASK_MODES } from './modes';
import { FavoriteButton } from './favorite-button';

type Tool = ReturnType<typeof collectionTools>[number] & { mode?: string };

/** One tool: icon, name, what it does and its mode, and a star. Rows in the list, tiles in the grid. */
function ToolItem({
    tool,
    palette,
    category,
    grid,
}: {
    tool: Tool;
    palette: string;
    category: CollectionId;
    grid: boolean;
}) {
    return (
        <li className={cn('group relative min-w-0', !grid && 'border-b border-line')}>
            <Link
                {...taskLink(tool.task)}
                className={cn(
                    'flex min-w-0 items-center gap-3 pr-12 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none',
                    grid
                        ? 'h-full rounded-xl border border-line bg-surface p-2 hover:border-line-strong'
                        : 'px-2 py-2 hover:bg-surface-2',
                )}
            >
                <WorkflowArt
                    icon={tool.icon}
                    palette={palette}
                    size="compact"
                    workflow={{ category, task: tool.task, name: tool.name }}
                />
                <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        {tool.name}
                        {category !== 'ai' && isAiTask(tool.task) && <AiBadge />}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-xs text-subtle">
                        {tool.description}
                        {tool.mode && ` · ${MODE_NAMES[tool.mode]}`}
                    </span>
                </span>
                <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={14}
                    className="shrink-0 text-subtle group-hover:text-ink"
                />
            </Link>
            <FavoriteButton
                task={tool.task}
                className="absolute top-1/2 right-8 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-pressed:opacity-100"
            />
        </li>
    );
}

/**
 * A group, like an app store category: filter by mode (the chips), filter by words, then a
 * dense list (or a grid for people who scan by icon). Enter with no match searches every group.
 */
export function CollectionPage({ id }: { id: CollectionId }) {
    const category = COLLECTIONS[id];
    const [mode, setMode] = useState('all');
    const [search, setSearch] = useState('');
    const [grid, setGrid] = useState<'list' | 'grid'>('list');
    const tools: Tool[] = useMemo(
        () => collectionTools(id).map((t) => ({ ...t, mode: TASK_MODES[t.task] })),
        [id],
    );
    const palette = (i: number) => workflowPalettes[i % workflowPalettes.length];
    const modes = useMemo(() => {
        const counts = new Map<string, number>();
        for (const t of tools) if (t.mode) counts.set(t.mode, (counts.get(t.mode) ?? 0) + 1);
        return [...counts].sort((a, b) => b[1] - a[1]);
    }, [tools]);
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = tools.filter(
        (t) =>
            (mode === 'all' || t.mode === mode) &&
            words.every((w) =>
                `${t.name} ${t.description} ${t.aliases.join(' ')}`.toLowerCase().includes(w),
            ),
    );

    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <section
                data-enter-group
                className="flex min-h-full flex-col rounded-xl border border-line bg-surface"
            >
                <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
                    <div className="min-w-0">
                        <h1 className="flex items-center gap-2 text-base font-semibold text-ink">
                            <HugeiconsIcon icon={category.icon} size={18} />
                            {category.label}
                        </h1>
                        <p className="text-[13px] text-subtle">
                            {tools.length} tools · {category.description}
                        </p>
                    </div>
                    <div className="ml-auto flex items-center gap-2 max-sm:hidden">
                        <TextBox
                            label={`Filter ${category.label.toLowerCase()} tools`}
                            icon={Search01Icon}
                            type="search"
                            value={search}
                            onChange={setSearch}
                            placeholder={`Filter ${category.label.toLowerCase()} tools`}
                            className="w-56"
                            onEnter={() => !shown.length && openSearchFor(search)}
                        />
                        <Segmented
                            ariaLabel="Show as"
                            value={grid}
                            onChange={setGrid}
                            items={[
                                {
                                    value: 'list',
                                    label: <HugeiconsIcon icon={ListViewIcon} />,
                                    title: 'List',
                                },
                                {
                                    value: 'grid',
                                    label: <HugeiconsIcon icon={GridViewIcon} />,
                                    title: 'Grid',
                                },
                            ]}
                        />
                    </div>
                </header>
                {modes.length > 1 && (
                    <div className="border-b border-line px-4 py-2">
                        <Segmented
                            variant="chips"
                            ariaLabel="Kind of tool"
                            value={mode}
                            onChange={setMode}
                            items={[
                                { value: 'all', label: 'All', count: tools.length },
                                ...modes.map(([m, n]) => ({
                                    value: m,
                                    label: MODE_NAMES[m] ?? m,
                                    count: n,
                                })),
                            ]}
                        />
                    </div>
                )}
                {shown.length ? (
                    <ul
                        className={cn(
                            'p-3',
                            grid === 'grid'
                                ? 'grid gap-2.5 @xl/workspace:grid-cols-2 @4xl/workspace:grid-cols-3 @6xl/workspace:grid-cols-4'
                                : 'grid gap-x-6 @4xl/workspace:grid-cols-2',
                        )}
                    >
                        {shown.map((t, i) => (
                            <ToolItem
                                key={t.task}
                                tool={t}
                                palette={palette(i)}
                                category={id}
                                grid={grid === 'grid'}
                            />
                        ))}
                    </ul>
                ) : (
                    <div className="flex flex-1">
                        <NoMatches title={`No tools match “${search}”`}>
                            Try a shorter word, or{' '}
                            <Button size="sm" onClick={() => openSearchFor(search)}>
                                Search all groups
                            </Button>
                        </NoMatches>
                    </div>
                )}
            </section>
        </main>
    );
}
