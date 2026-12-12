import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    InformationCircleIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { Segmented } from '@/components/ui/segmented';
import { OptionsStrip, StatusBar } from '@/components/workspace/mode';
import { cn } from '@/lib/utils';
import { TASKS, taskLink, toolOf, toolOrder, type TaskId } from '@/features/json/tasks/registry';

import { SPLIT } from './layout';

/**
 * Input | result pages in the spec's frame: the options strip on top, the two panes, and the status
 * bar under both. `split` replaces the panes' grid (PICKER_SPLIT, EVEN_SPLIT…).
 */
export function SplitMode({
    options,
    status,
    split = SPLIT,
    children,
}: {
    options?: ReactNode;
    status?: ReactNode;
    split?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex h-full min-h-[360px] flex-col">
            {options && (
                <OptionsStrip className="no-scrollbar flex-nowrap overflow-x-auto whitespace-nowrap">
                    {options}
                </OptionsStrip>
            )}
            <div data-enter-group className={cn(split, 'h-auto min-h-0 flex-1')}>
                {children}
            </div>
            {status && <StatusBar>{status}</StatusBar>}
        </div>
    );
}

/** The tool's own modes (Decode · Sign, Encode · Decode…) as the strip's first switch. */
export function TaskSwitch({ task }: { task: TaskId }) {
    const navigate = useNavigate();
    const tasks = toolOrder(toolOf(task).id).filter((id) => TASKS[id].slug !== 'api');
    if (tasks.length < 2) return null;
    return (
        <Segmented
            variant="spec"
            ariaLabel="Mode"
            value={task}
            onChange={(next) => void navigate(taskLink(next))}
            items={tasks.map((id) => ({ value: id, label: TASKS[id].label }))}
        />
    );
}

const NOTE_ICON = { idle: InformationCircleIcon, ok: CheckmarkCircle02Icon, err: AlertCircleIcon };

/** The status bar's first item: ready, a problem, or what to do first. */
export function StatusNote({
    tone = 'idle',
    children,
}: {
    tone?: 'idle' | 'ok' | 'err';
    children: ReactNode;
}) {
    return (
        <span
            aria-live="polite"
            className={cn(
                'inline-flex min-w-0 items-center gap-1.5 truncate',
                tone === 'ok' && 'text-brand',
                tone === 'err' && 'text-danger',
            )}
        >
            <HugeiconsIcon icon={NOTE_ICON[tone]} className="size-3.5 shrink-0" />
            <span className="truncate">{children}</span>
        </span>
    );
}

/** "UTF-8 · 172 B" for the status bar's right end. */
export const utf8Size = (text: string) => {
    const bytes = new TextEncoder().encode(text).length;
    return `UTF-8 · ${bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`}`;
};
