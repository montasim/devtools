import {
    ArrowDown01Icon,
    Bookmark01Icon,
    GitCompareIcon,
    MoreVerticalIcon,
    Share08Icon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Segmented } from '@/components/ui/segmented';
import { AppTour, GuideButton } from '@/features/guide/guide';
import { guideFor } from '@/features/guide/guides';

import { isSingleTask, TASKS, type TaskId, toolOf, toolOrder } from '../tasks/registry';
import { TaskMenu } from './task-menu';

interface TaskToolbarProps {
    task: TaskId;
    lastTask: TaskId;
    /** Any input can be saved, even with an error to fix later. */
    canSave: boolean;
    /** Sharing needs input that reads. */
    canShare: boolean;
    /** Why Save / Share are off (titles follow the input's state). */
    inputEmpty: boolean;
    /** Save and Share exist for this task (not for quick lookups, generators or big files). */
    library: boolean;
    /** Tooltip while there is nothing to save or share (tools whose "input" is settings, not text). */
    emptyHint?: string;
    /** A workspace with a visible heading can omit the toolbar's screen-reader heading. */
    showHeading?: boolean;
    onPick: (task: TaskId) => void;
    onSave: () => void;
    onShare: () => void;
}

const menuItem =
    'gap-2.5 px-3 py-2 data-[highlighted]:bg-slate-100 dark:data-[highlighted]:bg-white/5 [&_svg]:text-slate-500';

/** Tasks on the left, session actions (Save / Share) and the Workspace · Compare switch on the right. */
export function TaskToolbar({
    task,
    lastTask,
    canSave,
    canShare,
    inputEmpty,
    library,
    emptyHint,
    showHeading = true,
    onPick,
    onSave,
    onShare,
}: TaskToolbarProps) {
    const tool = toolOf(task);
    const compareTask = tool.compareTask;
    const isCompare = !!TASKS[task].twoInputs;
    // The tool's common tasks, plus the active task when it was picked from "More" (shown exactly once, highlighted)
    // The tool's API tab gets its own button beside Guide, never a chip
    const apiTask = toolOrder(tool.id).find((id) => TASKS[id].slug === 'api');
    const chips =
        tool.quick.includes(task) || isCompare || task === apiTask
            ? tool.quick
            : [...tool.quick, task];
    // "More" only when some task has no chip (YAML and XML show all of theirs)
    const hasMore = toolOrder(tool.id).some((id) => id !== apiTask && !chips.includes(id));
    // One task and no Compare: no task bar to show
    const single = isSingleTask(tool.id);
    // One task besides API (and no Compare): no lone chip; the API button switches back instead
    const mainTasks = toolOrder(tool.id).filter((id) => id !== apiTask);
    const lone = !single && !compareTask && mainTasks.length === 1;
    const backFromApi = lone && task === apiTask ? mainTasks[0] : null;
    const noChips = single || lone;
    // Share and URL shortener: Save and Share stay as buttons on phones (no Actions menu)
    const phoneButtons = tool.id === 'share' || tool.id === 'url-shortener';
    const [shownTasks, setShownTasks] = useState<TaskId[] | null>(null);
    const menuOpen = shownTasks !== null;
    const moreBtn = useRef<HTMLButtonElement>(null);
    const chipRow = useRef<HTMLDivElement>(null);

    useEffect(() => {
        chipRow.current
            ?.querySelector('[aria-checked="true"]')
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, [task]);

    function openTaskMenu() {
        const row = chipRow.current?.querySelector('[role="radiogroup"]');
        const viewport = row?.getBoundingClientRect();
        const visibleChips = chips.filter((id) => {
            const rect = row?.querySelector(`[data-value="${id}"]`)?.getBoundingClientRect();
            return (
                rect &&
                viewport &&
                rect.left >= viewport.left - 1 &&
                rect.right <= viewport.right + 1
            );
        });
        setShownTasks(apiTask ? [...visibleChips, apiTask] : visibleChips);
    }

    const saveTitle = inputEmpty
        ? (emptyHint ?? 'Add some input to save it')
        : !canSave
          ? 'Fix the error in your input to save it'
          : 'Save your input, task and settings to Library (Ctrl+S)';
    const shareTitle = inputEmpty
        ? (emptyHint ?? 'Add some input to share it')
        : !canShare
          ? 'Fix the error in your input to share it'
          : 'Share a read-only link to your input and result';

    return (
        <>
            {/* The once-only tour of the parts every tool shares */}
            <AppTour />
            {/* Nothing to offer (one task, nothing to save, no Compare): no toolbar at all */}
            {!(single && !library && !compareTask && !guideFor(task)) && (
                <section
                    className={cn(
                        'relative z-30 mx-(--page-gutter) mt-(--page-gutter) shrink-0 rounded-xl border border-slate-200 bg-white motion-safe:animate-[ws-fade_.4s_ease-out_both] dark:border-white/10 dark:bg-zinc-900',
                        menuOpen && 'z-45',
                    )}
                >
                    <div className="flex h-12 items-center gap-2 px-3 sm:gap-3 sm:px-4">
                        {showHeading && <h1 className="sr-only">{tool.name} workspace</h1>}

                        {/* How the page works (pages with a guide), first, then a divider before the tasks */}
                        {guideFor(task) && (
                            <>
                                <span data-guide="app-guide" className="-ml-1 shrink-0">
                                    <GuideButton task={task} />
                                </span>
                                {apiTask && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        aria-pressed={task === apiTask}
                                        onClick={() => onPick(backFromApi ?? apiTask)}
                                        title={
                                            backFromApi
                                                ? `Back to ${TASKS[backFromApi].label}`
                                                : TASKS[apiTask].description
                                        }
                                        className="-ml-1 shrink-0 aria-pressed:bg-brand-50 aria-pressed:font-semibold aria-pressed:text-brand-700 dark:aria-pressed:bg-brand-500/10 dark:aria-pressed:text-brand-300"
                                    >
                                        <HugeiconsIcon
                                            icon={TASKS[apiTask].icon}
                                            size={14}
                                            className="nudge"
                                        />
                                        <span className="hidden sm:inline">
                                            {TASKS[apiTask].label}
                                        </span>
                                    </Button>
                                )}
                                {!noChips && (
                                    <span
                                        className="h-5 w-px shrink-0 bg-slate-200 dark:bg-white/10"
                                        aria-hidden
                                    />
                                )}
                            </>
                        )}

                        {/* Tasks: common ones as chips (the active one highlighted), the rest under "More" */}
                        {!noChips && (
                            <nav
                                aria-label="Tasks"
                                data-guide="app-tasks"
                                className="flex min-w-0 items-center gap-1"
                            >
                                <div ref={chipRow} className="flex min-w-0">
                                    <Segmented
                                        variant="chips"
                                        ariaLabel="Task"
                                        items={chips.map((id) => ({
                                            value: id,
                                            label: TASKS[id].label,
                                            title: TASKS[id].description,
                                            icon: (
                                                <HugeiconsIcon
                                                    icon={TASKS[id].icon}
                                                    size={14}
                                                    className="max-sm:hidden"
                                                />
                                            ),
                                        }))}
                                        value={isCompare ? null : task}
                                        onChange={onPick}
                                    />
                                </div>
                                {hasMore && (
                                    <button
                                        ref={moreBtn}
                                        type="button"
                                        aria-haspopup="dialog"
                                        aria-expanded={menuOpen}
                                        aria-controls="task-menu"
                                        onClick={openTaskMenu}
                                        title={`All ${toolOrder(tool.id).length} tasks (Alt+↓ / Alt+↑ to step through)`}
                                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 text-xs font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 aria-expanded:border-solid aria-expanded:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:text-white dark:aria-expanded:bg-white/10"
                                    >
                                        More
                                        <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
                                    </button>
                                )}
                            </nav>
                        )}
                        {shownTasks && (
                            <TaskMenu
                                active={task}
                                onPick={onPick}
                                onClose={() => setShownTasks(null)}
                                buttonRef={moreBtn}
                                shown={shownTasks}
                            />
                        )}

                        {/* Session actions: they act on the whole session (input + task + options), not just the result */}
                        {library && (
                            <div
                                data-guide="app-save"
                                className={cn(
                                    'ml-auto shrink-0 items-center gap-2',
                                    phoneButtons ? 'flex' : 'hidden sm:flex',
                                )}
                            >
                                <Button
                                    size="sm"
                                    onClick={onSave}
                                    disabled={!canSave}
                                    title={saveTitle}
                                >
                                    <HugeiconsIcon
                                        icon={Bookmark01Icon}
                                        size={14}
                                        className="nudge nudge-lift"
                                    />
                                    <span className={phoneButtons ? undefined : 'hidden sm:inline'}>
                                        Save
                                    </span>
                                </Button>
                                {task !== 'text-share' && (
                                    <Button
                                        size="sm"
                                        onClick={onShare}
                                        disabled={!canShare}
                                        title={shareTitle}
                                    >
                                        <HugeiconsIcon
                                            icon={Share08Icon}
                                            size={14}
                                            className="nudge nudge-share"
                                        />
                                        <span
                                            className={
                                                phoneButtons ? undefined : 'hidden sm:inline'
                                            }
                                        >
                                            Share
                                        </span>
                                    </Button>
                                )}
                            </div>
                        )}
                        {/* Without Save / Share, the switch still sits at the right end */}
                        {!library && <span className="ml-auto hidden sm:block" aria-hidden />}
                        {/* Divides Save / Share from the Workspace · Compare switch (none without Compare) */}
                        {library && compareTask && (
                            <span
                                className="hidden h-5 w-px shrink-0 bg-slate-200 sm:block dark:bg-white/10"
                                aria-hidden
                            />
                        )}

                        {/* Phones: one labelled menu instead of four unlabeled icons */}
                        {(library || compareTask) && !phoneButtons && (
                            <div data-guide="app-save" className="relative ml-auto sm:hidden">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            size="sm"
                                            aria-label="Actions"
                                            title="Save, Share and more"
                                            className="w-8 px-0"
                                        >
                                            <HugeiconsIcon icon={MoreVerticalIcon} size={16} />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        id="actions-menu"
                                        align="end"
                                        sideOffset={8}
                                        aria-label="Actions"
                                        className="w-56 min-w-0 border-slate-200 bg-white p-1 text-sm dark:border-white/10 dark:bg-zinc-900"
                                    >
                                        <DropdownMenuItem
                                            disabled={!canSave}
                                            onSelect={onSave}
                                            className={menuItem}
                                        >
                                            <HugeiconsIcon icon={Bookmark01Icon} size={16} />
                                            Save to Library
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            disabled={!canShare}
                                            onSelect={onShare}
                                            className={menuItem}
                                        >
                                            <HugeiconsIcon icon={Share08Icon} size={16} />
                                            Share a read-only link
                                        </DropdownMenuItem>
                                        {compareTask && (
                                            <>
                                                <DropdownMenuSeparator className="my-1 bg-slate-100 dark:bg-white/5" />
                                                <DropdownMenuItem
                                                    onSelect={() =>
                                                        onPick(isCompare ? lastTask : compareTask)
                                                    }
                                                    className={menuItem}
                                                >
                                                    <HugeiconsIcon
                                                        icon={GitCompareIcon}
                                                        size={16}
                                                    />
                                                    <span>
                                                        {isCompare
                                                            ? 'Back to the Workspace'
                                                            : 'Compare two versions'}
                                                    </span>
                                                </DropdownMenuItem>
                                            </>
                                        )}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        )}

                        {/* Mode switch: Workspace (one input, many tasks) or Compare (two inputs, differences).
                    Tools without Compare (Encode & decode) have no switch. */}
                        {compareTask && (
                            <Segmented
                                ariaLabel="Mode"
                                variant="mode"
                                className="hidden sm:flex"
                                items={[
                                    {
                                        value: 'workspace',
                                        label: <span className="hidden md:inline">Workspace</span>,
                                        title: 'Workspace — one input, many tasks',
                                        icon: <HugeiconsIcon icon={Wrench01Icon} size={14} />,
                                    },
                                    {
                                        value: 'compare',
                                        label: <span className="hidden md:inline">Compare</span>,
                                        title: 'Compare — see what changed between two versions',
                                        icon: (
                                            <HugeiconsIcon
                                                icon={GitCompareIcon}
                                                size={14}
                                                className="nudge nudge-spin"
                                            />
                                        ),
                                    },
                                ]}
                                value={isCompare ? 'compare' : 'workspace'}
                                onChange={(m) => onPick(m === 'compare' ? compareTask : lastTask)}
                            />
                        )}
                    </div>
                </section>
            )}
        </>
    );
}
