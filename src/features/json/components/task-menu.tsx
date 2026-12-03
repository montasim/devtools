import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Fragment, type KeyboardEvent, type RefObject, useEffect, useRef, useState } from 'react';

import { TASKS, type TaskId, toolOf, toolOrder } from '../tasks/registry';

interface TaskMenuProps {
    active: TaskId;
    onPick: (task: TaskId) => void;
    onClose: (focusButton: boolean) => void;
    /** The "More" button: clicks on it toggle the menu instead of counting as "outside". */
    buttonRef: RefObject<HTMLButtonElement | null>;
    /** Tasks the bar already shows (its chips, the API button): left out unless the filter is in use. */
    shown: TaskId[];
}

const haystack = (id: TaskId, group: string) =>
    `${TASKS[id].label} ${TASKS[id].description} ${group}`.toLowerCase();

/** The task menu under the toolbar: the tasks the bar doesn’t show, grouped by intent; the filter searches them all. */
export function TaskMenu({ active, onPick, onClose, buttonRef, shown }: TaskMenuProps) {
    const [q, setQ] = useState('');
    const box = useRef<HTMLDivElement>(null);
    const filter = useRef<HTMLInputElement>(null);
    const query = q.trim().toLowerCase();
    const matches = (id: TaskId, group: string) =>
        query ? haystack(id, group).includes(query) : !shown.includes(id);
    // The tool's balanced columns of groups, e.g. JSON: [Clean up, Check] [Convert JSON to…] [Explore, Convert to JSON]
    const tool = toolOf(active);
    const groupColumns = tool.menuColumns.map((names) =>
        names.map((n) => tool.groups.find((g) => g.name === n)!),
    );
    const columns = groupColumns
        .map((col) =>
            col
                .map((g) => ({ ...g, tasks: g.tasks.filter((id) => matches(id, g.name)) }))
                .filter((g) => g.tasks.length),
        )
        .filter((col) => col.length);

    useEffect(() => {
        filter.current?.focus();
        const onDown = (e: MouseEvent) => {
            const t = e.target as Node;
            if (!box.current?.contains(t) && !buttonRef.current?.contains(t)) onClose(false);
        };
        document.addEventListener('click', onDown);
        return () => document.removeEventListener('click', onDown);
    }, [onClose, buttonRef]);

    const items = () => [...(box.current?.querySelectorAll<HTMLElement>('[data-task]') ?? [])];
    const onKeyDown = (e: KeyboardEvent) => {
        const list = items();
        const i = list.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'Escape') onClose(true);
        if (e.key === 'Enter' && document.activeElement === filter.current && list[0]) {
            e.preventDefault();
            list[0].click();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const next = e.key === 'ArrowDown' ? (i < 0 ? 0 : i + 1) : i - 1;
            if (next < 0) filter.current?.focus();
            else list[Math.min(next, list.length - 1)]?.focus();
        }
    };

    return (
        <div
            ref={box}
            id="task-menu"
            role="menu"
            aria-label="Tasks"
            onKeyDown={onKeyDown}
            className="absolute top-12 left-3 z-40 w-[min(calc(100vw-1.5rem),780px)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl sm:left-4 dark:border-white/10 dark:bg-zinc-900"
        >
            <div className="border-b border-slate-100 p-2 dark:border-white/5">
                <label className="relative block">
                    <span className="sr-only">Filter tasks</span>
                    <HugeiconsIcon
                        icon={Search01Icon}
                        size={16}
                        className="absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
                    />
                    <input
                        ref={filter}
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder={`Filter ${toolOrder(tool.id).length} tasks… ${tool.filterHint}`}
                        autoComplete="off"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-white/5"
                    />
                </label>
            </div>
            <div className="p-2">
                <div className="gap-x-2 sm:columns-2 lg:columns-3">
                    {columns.map((col) => (
                        <Fragment key={col[0].name}>
                            {col.map((g) => (
                                <div
                                    key={g.name}
                                    role="group"
                                    aria-label={g.name}
                                    data-task-group
                                    className="mb-3 break-inside-avoid"
                                >
                                    <p className="mb-1 px-2 pt-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                        {g.name}
                                    </p>
                                    {g.tasks.map((id) => (
                                        <a
                                            key={id}
                                            href={`/json/${id}`}
                                            role="menuitemradio"
                                            aria-checked={id === active}
                                            data-task={id}
                                            title={TASKS[id].description}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                onPick(id);
                                                onClose(false);
                                            }}
                                            className="group flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm outline-none hover:bg-slate-100 focus-visible:bg-slate-100 aria-checked:bg-brand-50 dark:hover:bg-white/5 dark:focus-visible:bg-white/5 dark:aria-checked:bg-brand-500/10"
                                        >
                                            <HugeiconsIcon
                                                icon={TASKS[id].icon}
                                                size={16}
                                                className="mt-0.5 shrink-0 text-slate-500 group-aria-checked:text-brand-600 dark:text-slate-400 dark:group-aria-checked:text-brand-400"
                                            />
                                            <span className="min-w-0">
                                                <span className="block text-slate-800 group-aria-checked:text-brand-700 dark:text-slate-200 dark:group-aria-checked:text-brand-300">
                                                    {TASKS[id].label}
                                                </span>
                                                <span className="block text-xs text-slate-500 dark:text-slate-400">
                                                    {TASKS[id].description}
                                                </span>
                                            </span>
                                        </a>
                                    ))}
                                </div>
                            ))}
                        </Fragment>
                    ))}
                </div>
                {!columns.length && (
                    <p className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                        No task matches that. Try “convert”, “check” or a format name like “yaml”.
                    </p>
                )}
            </div>
            <div className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-white/5 dark:text-slate-400">
                Your input stays when you switch tasks.
            </div>
        </div>
    );
}
