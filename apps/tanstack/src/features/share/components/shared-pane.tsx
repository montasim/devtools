import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    Download01Icon,
    Tick02Icon,
    ViewIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

interface SharedPaneProps {
    id: string;
    title: string;
    /** Icon or A/B letter shown before the title. */
    badge: ReactNode;
    actions: ReactNode;
    className: string;
    status: ReactNode;
    meta: string;
    /** Code panes get a "Wrap lines" toggle; tree and compare results don't. */
    wrap?: { on: boolean; set: (on: boolean) => void };
    children: ReactNode;
}

/** A read-only pane like the workspace ones: header · body · footer (status, lines · size, Wrap lines). */
export function SharedPane({
    id,
    title,
    badge,
    actions,
    className,
    status,
    meta,
    wrap,
    children,
}: SharedPaneProps) {
    return (
        <section
            aria-labelledby={`${id}-h`}
            className={cn(
                'flex min-h-[320px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900',
                className,
            )}
        >
            <div className="flex h-11 shrink-0 items-center gap-2 border-b border-slate-200 pr-2 pl-4 dark:border-white/10">
                <h2
                    id={`${id}-h`}
                    className="mr-auto flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"
                >
                    {badge}
                    {title}
                </h2>
                {actions}
            </div>
            {/* Opaque, so the browser can scroll it on the GPU instead of repainting every frame */}
            <div
                className="min-h-0 flex-1 overflow-auto bg-white dark:bg-zinc-900"
                tabIndex={0}
                aria-label={title}
            >
                {children}
            </div>
            <div className="flex shrink-0 items-center gap-3 border-t border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                {status}
                <span className="ml-auto">{meta}</span>
                {wrap && (
                    <label className="flex cursor-pointer items-center gap-1.5">
                        <Checkbox checked={wrap.on} onCheckedChange={(c) => wrap.set(c === true)} />{' '}
                        Wrap lines
                    </label>
                )}
            </div>
        </section>
    );
}

/** Icon in the pane title (brand green). */
export const PaneIcon = ({ icon }: { icon: IconSvgElement }) => (
    <HugeiconsIcon icon={icon} size={16} className="text-brand-600 dark:text-brand-400" />
);

/** "A" / "B" letter badge for the Compare panes. */
export const PaneLetter = ({ letter, className }: { letter: string; className: string }) => (
    <span
        aria-hidden
        className={cn('grid size-5 place-items-center rounded-md text-[11px] font-bold', className)}
    >
        {letter}
    </span>
);

const PANE_BUTTON =
    'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5';

/** Copy in a pane header; confirms with a tick and "Copied" for a moment. */
export function PaneCopyButton({ text, what }: { text: string; what: string }) {
    const { copy, copied } = useCopy();
    return (
        <button
            type="button"
            title="Copy"
            onClick={() => copy(text, what)}
            className={cn(PANE_BUTTON, copied && 'copied')}
        >
            <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={14} />
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
        </button>
    );
}

export function PaneDownloadButton({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" title="Download" onClick={onClick} className={PANE_BUTTON}>
            <HugeiconsIcon icon={Download01Icon} size={14} className="hv-icon hv-download" />
            <span className="hidden sm:inline">Download</span>
        </button>
    );
}

/** Footer status, like the workspace's "Valid JSON" / "Valid XML". */
export function PaneStatus({
    tone,
    icon,
    children,
}: {
    tone: 'ok' | 'err' | 'info';
    icon?: IconSvgElement;
    children: ReactNode;
}) {
    const map = {
        ok: { cls: 'font-medium text-brand-700 dark:text-brand-400', icon: CheckmarkCircle02Icon },
        err: { cls: 'font-medium text-rose-600 dark:text-rose-400', icon: AlertCircleIcon },
        info: { cls: '', icon: ViewIcon },
    }[tone];
    return (
        <span className={cn('inline-flex items-center gap-1.5', map.cls)}>
            <HugeiconsIcon icon={icon ?? map.icon} size={14} />
            {children}
        </span>
    );
}
