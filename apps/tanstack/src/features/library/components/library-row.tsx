import {
    ArrowRight02Icon,
    Bookmark01Icon,
    Copy01Icon,
    Delete02Icon,
    LinkSquare01Icon,
    SquareLock02Icon,
    Tick02Icon,
    Unlink02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import { ago, preview, toolLabel, until } from '../format';
import type { OwnedLink, RecentItem, SavedItem } from '../model';

const ROW =
    'lib-row flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-soft sm:flex-nowrap dark:border-white/10 dark:bg-zinc-900';
const GHOST =
    'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-slate-300 dark:hover:bg-white/5';
const DANGER = 'hover:bg-rose-50! hover:text-rose-600! dark:hover:bg-rose-500/10!';

/** Brand tile with the task's icon (grows a little when the row is hovered). */
const TaskTile = ({ task }: { task: TaskId }) => (
    <span className="lib-tile grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
        <HugeiconsIcon icon={TASKS[task].icon} size={18} />
    </span>
);

/** Quiet row action: icon + label (label hidden on phones but still read out). */
function RowButton({
    icon,
    label,
    onClick,
    danger,
    iconClass,
    className,
}: {
    icon: IconSvgElement;
    label: ReactNode;
    onClick: () => void;
    danger?: boolean;
    iconClass?: string;
    className?: string;
}) {
    return (
        <button type="button" onClick={onClick} className={cn(GHOST, danger && DANGER, className)}>
            <HugeiconsIcon icon={icon} size={14} className={iconClass} />
            <span className="hidden sm:inline">{label}</span>
            <span className="sr-only sm:hidden">{label}</span>
        </button>
    );
}

/** Copy that confirms on itself (tick + "Copied") as well as with a toast. */
function CopyButton({ text, label, what }: { text: string; label: string; what: string }) {
    const { copy, copied } = useCopy();
    return (
        <RowButton
            icon={copied ? Tick02Icon : Copy01Icon}
            label={copied ? 'Copied' : label}
            onClick={() => copy(text, what)}
            className={cn(copied && 'copied')}
        />
    );
}

interface ItemRowProps {
    item: SavedItem | RecentItem;
    kind: 'saved' | 'recent';
    onOpen: () => void;
    onKeep?: () => void;
    onDelete: () => void;
}

/** Saved or Recent: title, a one-line preview, and Open · Copy · (Save) · Delete. */
export function ItemRow({ item, kind, onOpen, onKeep, onDelete }: ItemRowProps) {
    const tname = toolLabel(item.task);
    const title =
        kind === 'recent' ? `${tname} · ${ago(item.createdAt)}` : (item as SavedItem).title;
    return (
        <li data-row={item.id} className={ROW}>
            <TaskTile task={item.task} />
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                    {title}
                </p>
                <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                    {preview(item.content)}
                </p>
                {kind === 'saved' && (
                    <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                        {tname} · saved {ago(item.createdAt)}
                    </p>
                )}
            </div>
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    onClick={onOpen}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-transparent dark:text-slate-200 dark:hover:bg-white/5"
                >
                    <HugeiconsIcon icon={ArrowRight02Icon} size={14} className="hv-icon hv-arrow" />
                    Open
                </button>
                <CopyButton text={item.content} label="Copy" what="Content copied" />
                {onKeep && (
                    <RowButton
                        icon={Bookmark01Icon}
                        label="Save"
                        onClick={onKeep}
                        iconClass="hv-icon hv-bookmark"
                    />
                )}
                <RowButton
                    icon={Delete02Icon}
                    label="Delete"
                    onClick={onDelete}
                    danger
                    iconClass="hv-icon hv-delete"
                />
            </div>
        </li>
    );
}

interface LinkRowProps {
    link: OwnedLink;
    url: string;
    host: string;
    state: 'live' | 'expired' | 'revoked';
    views: number | null;
    onRevoke: () => void;
    onRemove: () => void;
}

/** A link you shared: status badge, its address, views, and Open · Copy link · Revoke (or Remove once it's off). */
export function LinkRow({ link, url, host, state, views, onRevoke, onRemove }: LinkRowProps) {
    const live = state === 'live';
    const left = until(link.expiresAt);
    return (
        <li data-row={link.code} className={cn(ROW, !live && 'opacity-70')}>
            <TaskTile task={link.task} />
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                    <span
                        className={cn(
                            'truncate text-sm font-medium',
                            link.title
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-600 italic dark:text-slate-300',
                        )}
                    >
                        {link.title || 'Untitled link'}
                    </span>
                    {live ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                            <span className="size-1.5 rounded-full bg-brand-500" />
                            {left === 'never' || left == null
                                ? 'Active · never expires'
                                : `Active · expires ${left}`}
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-white/10 dark:text-slate-400">
                            <span className="size-1.5 rounded-full bg-slate-400" />
                            {state === 'revoked' ? 'Revoked' : 'Expired'}
                        </span>
                    )}
                    {link.protected && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <HugeiconsIcon icon={SquareLock02Icon} size={11} />
                            Password
                        </span>
                    )}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <code className="font-mono">
                        {host}/s/{link.code}
                    </code>{' '}
                    · {toolLabel(link.task)} · created {ago(link.createdAt)}
                    {views != null && ` · ${views} view${views === 1 ? '' : 's'}`}
                </p>
            </div>
            <div className="flex items-center gap-1">
                {live ? (
                    <>
                        <RowButton
                            icon={LinkSquare01Icon}
                            label="Open"
                            onClick={() => window.open(url, '_blank', 'noopener')}
                            iconClass="hv-icon hv-link-out"
                        />
                        <CopyButton text={url} label="Copy link" what="Link copied" />
                        <RowButton icon={Unlink02Icon} label="Revoke" onClick={onRevoke} danger />
                    </>
                ) : (
                    <RowButton
                        icon={Delete02Icon}
                        label="Remove"
                        onClick={onRemove}
                        iconClass="hv-icon hv-delete"
                    />
                )}
            </div>
        </li>
    );
}
