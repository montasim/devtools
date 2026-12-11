import {
    ArrowDown01Icon,
    Bookmark01Icon,
    GitCompareIcon,
    Share08Icon,
    Tick02Icon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { VDivider } from '@/components/ui/surface';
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

/**
 * The spec's task bar (`.wh`): the tool's name opens its tasks; Guide, API, Save, Share and the
 * Workspace · Compare switch on the right.
 */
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
                    aria-label="Task bar"
                    className="relative z-30 flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-3 whitespace-nowrap"
                >
                    {showHeading && <h1 className="sr-only">{tool.name} workspace</h1>}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                title="Switch task"
                                className="flex min-w-0 items-center gap-1 rounded-md text-sm font-semibold focus-visible:outline-2 focus-visible:outline-brand [&>svg]:size-3.5 [&>svg]:shrink-0 [&>svg]:text-subtle"
                            >
                                <span className="truncate">{TASKS[task].label}</span>
                                <HugeiconsIcon icon={ArrowDown01Icon} />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                            <DropdownMenuLabel>{tool.name}</DropdownMenuLabel>
                            {toolOrder(tool.id).map((id) => (
                                <DropdownMenuItem key={id} onSelect={() => onPick(id)}>
                                    <HugeiconsIcon icon={TASKS[id].icon} />
                                    <span className="flex-1">{TASKS[id].label}</span>
                                    {id === task && (
                                        <HugeiconsIcon icon={Tick02Icon} className="text-brand" />
                                    )}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <span className="flex-1" aria-hidden />

                    {/* How the page works (pages with a guide), and the tool's API */}
                    {guideFor(task) && (
                        <>
                            <span data-guide="app-guide" className="shrink-0">
                                <GuideButton task={task} className="max-sm:w-8 max-sm:px-0" />
                            </span>
                            {apiTask && (
                                <Button
                                    variant={task === apiTask ? 'selected' : 'ghost'}
                                    aria-pressed={task === apiTask}
                                    onClick={() => onPick(backFromApi ?? apiTask)}
                                    title={
                                        backFromApi
                                            ? `Back to ${TASKS[backFromApi].label}`
                                            : TASKS[apiTask].description
                                    }
                                    className="max-sm:w-8 max-sm:px-0"
                                >
                                    <HugeiconsIcon icon={TASKS[apiTask].icon} className="nudge" />
                                    <span className="hidden sm:inline">{TASKS[apiTask].label}</span>
                                </Button>
                            )}
                        </>
                    )}

                    {/* Session actions: they act on the whole session (input + task + options), not just the result */}
                    {library && (
                        <div data-guide="app-save" className="flex shrink-0 items-center gap-2">
                            <Button
                                onClick={onSave}
                                disabled={!canSave}
                                title={saveTitle}
                                aria-label="Save"
                                className="max-sm:w-8 max-sm:px-0"
                            >
                                <HugeiconsIcon icon={Bookmark01Icon} className="nudge nudge-lift" />
                                <span className="hidden sm:inline">Save</span>
                            </Button>
                            {task !== 'text-share' && (
                                <Button
                                    onClick={onShare}
                                    disabled={!canShare}
                                    title={shareTitle}
                                    aria-label="Share"
                                    className="max-sm:w-8 max-sm:px-0"
                                >
                                    <HugeiconsIcon
                                        icon={Share08Icon}
                                        className="nudge nudge-share"
                                    />
                                    <span className="hidden sm:inline">Share</span>
                                </Button>
                            )}
                        </div>
                    )}

                    {/* Mode switch: Workspace (one input, many tasks) or Compare (two inputs, differences) */}
                    {compareTask && (
                        <>
                            <VDivider />
                            <Segmented
                                ariaLabel="Mode"
                                variant="spec"
                                items={[
                                    {
                                        value: 'workspace',
                                        label: <span className="hidden md:inline">Workspace</span>,
                                        title: 'Workspace — one input, many tasks',
                                        icon: <HugeiconsIcon icon={Wrench01Icon} />,
                                    },
                                    {
                                        value: 'compare',
                                        label: <span className="hidden md:inline">Compare</span>,
                                        title: 'Compare — see what changed between two versions',
                                        icon: (
                                            <HugeiconsIcon
                                                icon={GitCompareIcon}
                                                className="nudge nudge-spin"
                                            />
                                        ),
                                    },
                                ]}
                                value={isCompare ? 'compare' : 'workspace'}
                                onChange={(m) => onPick(m === 'compare' ? compareTask : lastTask)}
                            />
                        </>
                    )}
                </section>
            )}
        </>
    );
}
