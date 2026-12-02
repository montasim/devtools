import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';

import { isToolId, TASKS, type TaskId, taskLink, TOOLS } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import type { CatalogTool } from './tools';

const SHOWN = 4;

/** The tool's tasks, in the order its menu lists them (none for a tool without a page yet). */
export function tasksOf(tool: CatalogTool): TaskId[] {
    const id = (tool.route?.params as { tool?: string } | undefined)?.tool;
    return id && isToolId(id) ? TOOLS[id].groups.flatMap((g) => g.tasks) : [];
}

/**
 * A tool's tasks as small links straight to each one: the first four, then "+N more" to show the
 * rest in place. Sits above a card whose own link covers it (z-10), so both stay clickable.
 */
export function TaskChips({
    tasks,
    toolName,
    label = (t) => TASKS[t].label,
    onPick,
    className,
}: {
    tasks: TaskId[];
    toolName: string;
    /** How a task's name is drawn (the All tools page marks search matches). */
    label?: (t: TaskId) => ReactNode;
    /** After a task is picked (the Tools menu closes). */
    onPick?: () => void;
    className?: string;
}) {
    const [all, setAll] = useState(false);
    const extra = tasks.length - SHOWN;
    return (
        <ul
            className={cn('relative z-10 flex flex-wrap items-center gap-1.5', className)}
            aria-label={`${toolName} tasks`}
        >
            {(all ? tasks : tasks.slice(0, SHOWN)).map((t) => (
                <li key={t}>
                    <Link
                        {...taskLink(t)}
                        onClick={onPick}
                        className="block rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-brand-500/10 dark:hover:text-brand-300"
                    >
                        {label(t)}
                    </Link>
                </li>
            ))}
            {extra > 0 && (
                <li>
                    <button
                        type="button"
                        aria-expanded={all}
                        onClick={() => setAll(!all)}
                        className="block rounded-md px-1.5 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                    >
                        {all ? 'Show less' : `+${extra} more`}
                    </button>
                </li>
            )}
        </ul>
    );
}
