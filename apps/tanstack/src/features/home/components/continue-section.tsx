import { ArrowRight02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useNavigate } from '@tanstack/react-router';
import { taskParams } from '@/features/json/tasks/registry';
import { useMemo } from 'react';

import { TASKS } from '@/features/json/tasks/registry';
import { toolLabel } from '@/features/library/format';
import type { RecentItem, SavedItem } from '@/features/library/model';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { useLibrary } from '@/features/library/use-library';

type Item = (SavedItem & { kind: 'Saved' }) | (RecentItem & { kind: 'Recent' });

/** "Pick up where you left off": the 3 newest saved or recent items. Hidden when there is nothing yet. */
export function ContinueSection() {
    const navigate = useNavigate();
    const { saved, recent } = useLibrary();
    const items = useMemo<Item[]>(
        () =>
            [
                ...saved.map((x) => ({ ...x, kind: 'Saved' as const })),
                ...recent.map((x) => ({ ...x, kind: 'Recent' as const })),
            ]
                .sort((a, b) => b.createdAt - a.createdAt)
                .slice(0, 3),
        [saved, recent],
    );

    if (!items.length) return null;

    const open = (x: Item) => {
        loadIntoWorkspace(x);
        navigate({ to: '/$tool/$task', params: taskParams(x.task) });
    };

    return (
        <section id="continue" data-reveal className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
            <div className="flex items-end justify-between gap-4">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Pick up where you left off
                </h2>
                <Link
                    to="/library"
                    className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
                >
                    Open My library
                </Link>
            </div>
            <ul
                id="continue-list"
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
                {items.map((x) => (
                    <li key={`${x.kind}-${x.id}`} data-reveal>
                        <button
                            type="button"
                            onClick={() => open(x)}
                            className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-brand-300 hover:shadow-soft dark:border-white/10 dark:bg-zinc-900 dark:hover:border-brand-500/40"
                        >
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                                <HugeiconsIcon icon={TASKS[x.task].icon} size={18} />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold text-slate-900 dark:text-white">
                                    {x.kind === 'Saved'
                                        ? x.title || toolLabel(x.task)
                                        : toolLabel(x.task)}
                                </span>
                                <span className="mt-0.5 block truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                                    {x.content.slice(0, 80)}
                                </span>
                                <span className="mt-1 block text-xs text-slate-400">
                                    {x.kind} · {toolLabel(x.task)}
                                </span>
                            </span>
                            <HugeiconsIcon
                                icon={ArrowRight02Icon}
                                size={16}
                                className="hint-right mt-1 shrink-0 text-slate-400"
                            />
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
