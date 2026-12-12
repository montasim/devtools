import {
    Bookmark01Icon,
    Clock01Icon,
    Copy01Icon,
    Delete02Icon,
    LinkSquare01Icon,
    SquareLock02Icon,
    Tick02Icon,
    Unlink02Icon,
    ViewIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { Checkbox } from '@/components/ui/checkbox';
import { type TaskId, toolOf } from '@/features/json/tasks/registry';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import { ago, preview, toolLabel, until } from '../format';
import type { OwnedLink, RecentItem, SavedItem } from '../model';
import { LIBRARY_ROW, LIBRARY_ROW_ACTIONS, LIBRARY_ROW_DETAILS } from './library-row-layout';

const ICON_BTN =
    'grid size-8 place-items-center text-slate-500 first:rounded-l-[7px] last:rounded-r-[7px] hover:bg-slate-100 hover:text-slate-900 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white';
const DANGER = 'hover:bg-rose-50! hover:text-rose-600! dark:hover:bg-rose-500/10!';
const META = 'text-xs text-slate-500 tabular-nums dark:text-slate-400';
const PREVIEW =
    'min-w-0 max-w-full truncate rounded bg-slate-100/80 px-1.5 py-0.5 font-mono text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300';

/** The tool's icon on a soft tile. */
const TaskTile = ({ task, muted }: { task: TaskId; muted?: boolean }) => (
    <span
        className={cn(
            'lib-tile grid size-9 shrink-0 place-items-center rounded-lg',
            muted
                ? 'bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500'
                : 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400',
        )}
    >
        <HugeiconsIcon icon={toolOf(task).icon} size={16} />
    </span>
);

/** Picks the row for a bulk action (the list's header bar acts on what is picked). */
function PickBox({
    picked,
    onPick,
    name,
}: {
    picked: boolean;
    onPick: (on: boolean) => void;
    name: string;
}) {
    return (
        <Checkbox
            checked={picked}
            onCheckedChange={onPick}
            aria-label={`Select ${name}`}
            className="size-4 cursor-pointer"
        />
    );
}
const pickedRow = (on: boolean) =>
    on && 'bg-brand-50/60 hover:bg-brand-50 dark:bg-brand-500/[0.06] dark:hover:bg-brand-500/10';

/** A quiet icon action, named by its tooltip and for screen readers. */
function IconButton({
    icon,
    label,
    onClick,
    danger,
    className,
}: {
    icon: IconSvgElement;
    label: string;
    onClick: () => void;
    danger?: boolean;
    className?: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={label}
            aria-label={label}
            className={cn(ICON_BTN, danger && DANGER, className)}
        >
            <HugeiconsIcon icon={icon} size={16} />
        </button>
    );
}

/** Copy that confirms on itself (a tick) as well as with a toast. */
function CopyButton({ text, label, what }: { text: string; label: string; what: string }) {
    const { copy, copied } = useCopy();
    return (
        <IconButton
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
    picked: boolean;
    onPick: (on: boolean) => void;
    /** Wide screens: a click previews the item beside the list, a double click opens it. */
    onSelect?: () => void;
    selected?: boolean;
}

/** Saved or Recent work opens from its title and preview. */
export function ItemRow({
    item,
    kind,
    onOpen,
    onKeep,
    onDelete,
    picked,
    onPick,
    onSelect,
    selected,
}: ItemRowProps) {
    const tname = toolLabel(item.task);
    const when = ago(item.createdAt);
    const title = kind === 'saved' ? (item as SavedItem).title : tname;
    const excerpt = preview(item.content);
    return (
        <li
            data-row={item.id}
            className={cn(
                LIBRARY_ROW,
                'hover:bg-slate-50/80 dark:hover:bg-white/[0.03]',
                pickedRow(picked),
                selected && 'bg-brand-soft! shadow-[inset_2px_0_0_var(--color-brand)]',
            )}
        >
            <PickBox
                picked={picked}
                onPick={onPick}
                name={kind === 'saved' ? title : `${tname}, ${when}`}
            />
            <button
                type="button"
                aria-current={selected || undefined}
                onClick={onSelect ?? onOpen}
                onDoubleClick={onSelect && onOpen}
                title={`Open in ${tname}`}
                className="group flex min-w-0 items-center gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500"
            >
                <TaskTile task={item.task} />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
                        {title}
                    </span>
                    <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap">
                        {kind === 'saved' && (
                            <span
                                className={cn(
                                    META,
                                    'max-w-full truncate sm:max-w-[55%] sm:shrink-0',
                                )}
                            >
                                {tname}
                            </span>
                        )}
                        {excerpt && <span className={PREVIEW}>{excerpt}</span>}
                    </span>
                </span>
            </button>
            <div className={LIBRARY_ROW_DETAILS}>
                <span className={cn(META, 'inline-flex items-center gap-1.5 sm:justify-self-end')}>
                    <HugeiconsIcon icon={Clock01Icon} size={13} aria-hidden />
                    {when}
                </span>
                <div className={LIBRARY_ROW_ACTIONS}>
                    <CopyButton text={item.content} label="Copy content" what="Content copied" />
                    {onKeep && (
                        <IconButton
                            icon={Bookmark01Icon}
                            label="Save to Library"
                            onClick={onKeep}
                        />
                    )}
                    <IconButton icon={Delete02Icon} label="Delete" onClick={onDelete} danger />
                </div>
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
    picked: boolean;
    onPick: (on: boolean) => void;
}

/** A link you shared: its name and address, views and time left, then Open · Copy · Revoke (or Remove). */
export function LinkRow({
    link,
    url,
    host,
    state,
    views,
    onRevoke,
    onRemove,
    picked,
    onPick,
}: LinkRowProps) {
    const live = state === 'live';
    const left = until(link.expiresAt);
    const status = live
        ? left === 'never' || left == null
            ? 'Never expires'
            : `Expires ${left}`
        : state === 'revoked'
          ? 'Revoked'
          : 'Expired';
    return (
        <li
            data-row={link.code}
            className={cn(
                LIBRARY_ROW,
                'hover:bg-slate-50/80 dark:hover:bg-white/[0.03]',
                pickedRow(picked),
            )}
        >
            <PickBox picked={picked} onPick={onPick} name={link.title || `link ${link.code}`} />
            <div className="flex min-w-0 items-center gap-3">
                <TaskTile task={link.task} muted={!live} />
                <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-1.5">
                        <span
                            className={cn(
                                'truncate text-sm font-semibold',
                                !live
                                    ? 'text-slate-500 dark:text-slate-400'
                                    : link.title
                                      ? 'text-slate-900 dark:text-white'
                                      : 'text-slate-600 italic dark:text-slate-300',
                            )}
                        >
                            {link.title || 'Untitled link'}
                        </span>
                        {link.protected && (
                            <HugeiconsIcon
                                icon={SquareLock02Icon}
                                size={12}
                                className="shrink-0 text-slate-400"
                                aria-label="Password protected"
                            />
                        )}
                    </p>
                    <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <code className={PREVIEW}>
                            {host}/{link.code}
                        </code>
                        <span className={cn(META, 'max-w-full truncate')}>
                            {toolLabel(link.task)}
                        </span>
                    </div>
                </div>
            </div>
            <div className={LIBRARY_ROW_DETAILS}>
                <div
                    className={cn(
                        META,
                        'flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-col sm:items-end',
                    )}
                >
                    <span
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium whitespace-nowrap',
                            live
                                ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/10 dark:text-brand-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-400',
                        )}
                    >
                        <span
                            className={cn(
                                'size-1.5 rounded-full',
                                live ? 'bg-brand-500' : 'bg-slate-300 dark:bg-slate-600',
                            )}
                        />
                        {status}
                    </span>
                    <span className="mt-0.5 flex items-center justify-end gap-1">
                        <HugeiconsIcon icon={ViewIcon} size={12} />
                        {views == null ? '…' : `${views} view${views === 1 ? '' : 's'}`}
                    </span>
                </div>
                <div className={LIBRARY_ROW_ACTIONS}>
                    {live ? (
                        <>
                            <IconButton
                                icon={LinkSquare01Icon}
                                label="Open in a new tab"
                                onClick={() => window.open(url, '_blank', 'noopener')}
                            />
                            <CopyButton text={url} label="Copy link" what="Link copied" />
                            <IconButton
                                icon={Unlink02Icon}
                                label="Revoke"
                                onClick={onRevoke}
                                danger
                            />
                        </>
                    ) : (
                        <IconButton
                            icon={Delete02Icon}
                            label="Remove from the list"
                            onClick={onRemove}
                        />
                    )}
                </div>
            </div>
        </li>
    );
}
