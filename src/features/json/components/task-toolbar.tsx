import {
    Bookmark01Icon,
    GitCompareIcon,
    Share08Icon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/ui/segmented';
import { AppTour, GuideButton } from '@/features/guide/guide';
import { guideFor } from '@/features/guide/guides';

import { TASKS, type TaskId, toolOf, toolOrder } from '../tasks/registry';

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

/** Per tool, the task its API tab was last opened from (pages remount the bar on each task). */
const cameFrom = new Map<string, TaskId>();

/** Guide and API on the left, session actions (Save / Share) and the Workspace · Compare switch on the right. */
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
    // Tasks are picked from the tool navigation; the bar keeps Guide, API and the session actions.
    // The tool's API tab has its own button beside Guide, which also leads back from it.
    const apiTask = toolOrder(tool.id).find((id) => TASKS[id].slug === 'api');
    // The task the API tab was opened from (Compare counts as its workspace task)
    const here = isCompare ? lastTask : task;
    useEffect(() => {
        if (here !== apiTask) cameFrom.set(tool.id, here);
    }, [here, apiTask, tool.id]);
    const backFromApi =
        task !== apiTask
            ? undefined
            : (cameFrom.get(tool.id) ?? toolOrder(tool.id).find((id) => id !== apiTask));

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
            {/* Nothing to offer (no guide, nothing to save, no Compare): no toolbar at all */}
            {(library || compareTask || guideFor(task)) && (
                <section
                    className={cn(
                        'relative z-30 mx-(--page-gutter) mt-(--page-gutter) shrink-0 rounded-xl border border-slate-200 bg-white motion-safe:animate-[ws-fade_.4s_ease-out_both] dark:border-white/10 dark:bg-zinc-900',
                    )}
                >
                    <div className="flex h-12 items-center gap-2 px-3 sm:px-4">
                        {showHeading && <h1 className="sr-only">{tool.name} workspace</h1>}

                        {/* How the page works (pages with a guide), and the tool's API */}
                        {guideFor(task) && (
                            <>
                                <span data-guide="app-guide" className="shrink-0">
                                    <GuideButton task={task} className="max-sm:w-8 max-sm:px-0" />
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
                                        className="shrink-0 max-sm:w-8 max-sm:px-0 aria-pressed:bg-brand-50 aria-pressed:font-semibold aria-pressed:text-brand-700 dark:aria-pressed:bg-brand-500/10 dark:aria-pressed:text-brand-300"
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
                            </>
                        )}

                        {/* Session actions: they act on the whole session (input + task + options), not just the result */}
                        {library && (
                            <div
                                data-guide="app-save"
                                className="ml-auto flex shrink-0 items-center gap-2"
                            >
                                <Button
                                    size="sm"
                                    onClick={onSave}
                                    disabled={!canSave}
                                    title={saveTitle}
                                    aria-label="Save"
                                    className="max-sm:w-8 max-sm:px-0"
                                >
                                    <HugeiconsIcon
                                        icon={Bookmark01Icon}
                                        size={14}
                                        className="nudge nudge-lift"
                                    />
                                    <span className="hidden sm:inline">Save</span>
                                </Button>
                                {task !== 'text-share' && (
                                    <Button
                                        size="sm"
                                        onClick={onShare}
                                        disabled={!canShare}
                                        title={shareTitle}
                                        aria-label="Share"
                                        className="max-sm:w-8 max-sm:px-0"
                                    >
                                        <HugeiconsIcon
                                            icon={Share08Icon}
                                            size={14}
                                            className="nudge nudge-share"
                                        />
                                        <span className="hidden sm:inline">Share</span>
                                    </Button>
                                )}
                            </div>
                        )}
                        {/* Without Save / Share, the switch still sits at the right end */}
                        {!library && <span className="ml-auto" aria-hidden />}
                        {/* Divides Save / Share from the Workspace · Compare switch (none without Compare) */}
                        {library && compareTask && (
                            <span
                                className="h-5 w-px shrink-0 bg-slate-200 dark:bg-white/10"
                                aria-hidden
                            />
                        )}

                        {/* Mode switch: Workspace (one input, many tasks) or Compare (two inputs, differences).
                    Tools without Compare (Encode & decode) have no switch. */}
                        {compareTask && (
                            <Segmented
                                ariaLabel="Mode"
                                variant="mode"
                                // 32px with a border, like the buttons beside it
                                className="h-8 border border-slate-200 dark:border-white/10"
                                itemClassName="py-0"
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
