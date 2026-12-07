import { Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { Fragment, type KeyboardEvent, type RefObject, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { WorkflowArt, workflowPalettes } from '@/features/catalog/collection-art';

import { TASKS, type TaskId, isSingleTask, toolOf, toolOrder } from '../tasks/registry';

interface TaskMenuProps {
    active: TaskId;
    onPick: (task: TaskId) => void;
    onClose: () => void;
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
    const picked = useRef(false);
    const query = q.trim().toLowerCase();
    const matches = (id: TaskId, group: string) =>
        query ? haystack(id, group).includes(query) : !shown.includes(id);
    // The tool's balanced columns of groups, e.g. JSON: [Clean up, Check] [Convert JSON to…] [Explore, Convert to JSON]
    const tool = toolOf(active);
    const order = toolOrder(tool.id);
    const palettes = new Map(
        order.map((id, index) => [id, workflowPalettes[index % workflowPalettes.length]]),
    );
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

    const items = () => [...(box.current?.querySelectorAll<HTMLElement>('[data-task]') ?? [])];
    const onKeyDown = (e: KeyboardEvent) => {
        const list = items();
        const i = list.indexOf(document.activeElement as HTMLElement);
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
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogOverlay className="z-40" />
            <DialogPrimitive.Content
                ref={box}
                id="task-menu"
                aria-describedby={undefined}
                onKeyDown={onKeyDown}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    filter.current?.focus();
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (!picked.current) buttonRef.current?.focus();
                }}
                className="absolute top-12 right-3 left-3 z-50 max-w-[1040px] overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl outline-none sm:right-4 sm:left-4 dark:border-white/15 dark:bg-zinc-900"
            >
                <DialogTitle className="sr-only">Choose a task</DialogTitle>
                <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-3 sm:px-4 dark:border-white/10 dark:bg-zinc-950/40">
                    <label className="relative block min-w-0 flex-1">
                        <span className="sr-only">Filter tasks</span>
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={18}
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-600 dark:text-slate-300"
                        />
                        <input
                            ref={filter}
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder={`Filter ${order.length} tasks… ${tool.filterHint}`}
                            autoComplete="off"
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-950 outline-none placeholder:text-slate-600 focus:border-brand-600 focus:ring-2 focus:ring-brand-500/30 dark:border-white/20 dark:bg-zinc-900 dark:text-white dark:placeholder:text-slate-400 dark:focus:border-brand-400"
                        />
                    </label>
                    <DialogClose asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Close task menu">
                            <HugeiconsIcon icon={Cancel01Icon} />
                        </Button>
                    </DialogClose>
                </div>
                <div
                    role="menu"
                    aria-label="Tasks"
                    className="@container max-h-[min(65dvh,36rem,calc(100dvh-var(--site-header-height,68px)-12rem))] overflow-y-auto overscroll-contain p-3 sm:p-4"
                >
                    <div className="gap-x-5 @min-[40rem]:columns-2 @min-[60rem]:columns-3">
                        {columns.map((col) => (
                            <Fragment key={col[0].name}>
                                {col.map((g) => (
                                    <div
                                        key={g.name}
                                        role="group"
                                        aria-label={g.name}
                                        data-task-group
                                        className="mb-5 break-inside-avoid"
                                    >
                                        <p className="mb-1.5 border-b border-slate-200 px-2 pb-2 text-xs font-semibold tracking-wide text-slate-600 dark:border-white/10 dark:text-slate-300">
                                            {g.name}
                                        </p>
                                        {g.tasks.map((id) => (
                                            <a
                                                key={id}
                                                href={
                                                    isSingleTask(tool.id)
                                                        ? `/tools/${tool.id}`
                                                        : `/tools/${tool.id}/${TASKS[id].slug}`
                                                }
                                                role="menuitemradio"
                                                aria-checked={id === active}
                                                data-task={id}
                                                title={TASKS[id].description}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    picked.current = true;
                                                    onPick(id);
                                                    onClose();
                                                }}
                                                className="group flex break-inside-avoid items-center gap-3 rounded-lg border border-transparent px-2 py-2 text-sm outline-none hover:bg-slate-100 focus-visible:border-brand-600 focus-visible:bg-brand-50 aria-checked:border-brand-200 aria-checked:bg-brand-50 dark:hover:bg-white/10 dark:focus-visible:border-brand-400 dark:focus-visible:bg-brand-900/45 dark:aria-checked:border-brand-700 dark:aria-checked:bg-brand-900/35"
                                            >
                                                <WorkflowArt
                                                    icon={TASKS[id].icon}
                                                    palette={
                                                        palettes.get(id) ?? workflowPalettes[0]
                                                    }
                                                    size="thumbnail"
                                                    workflow={{ task: id }}
                                                />
                                                <span className="min-w-0 break-words">
                                                    <span className="block leading-snug font-medium text-slate-800 group-aria-checked:text-brand-700 dark:text-slate-100 dark:group-aria-checked:text-brand-200">
                                                        {TASKS[id].label}
                                                    </span>
                                                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 dark:text-slate-300">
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
                        <p className="px-3 py-8 text-center text-sm text-slate-700 dark:text-slate-300">
                            No task matches that. Try “convert”, “check” or a format name like
                            “yaml”.
                        </p>
                    )}
                </div>
                <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 dark:border-white/10 dark:bg-zinc-950/40 dark:text-slate-300">
                    Your input stays when you switch tasks.
                </div>
            </DialogPrimitive.Content>
        </Dialog>
    );
}
