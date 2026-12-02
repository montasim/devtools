import {
    Bookmark01Icon,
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
import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import { ago, preview, toolLabel, until } from '../format';
import type { OwnedLink, RecentItem, SavedItem } from '../model';

// Rows of one list inside the section card: divided by a line, tinted on hover
const ROW =
    'lib-row group flex items-center gap-3 max-sm:flex-wrap border-b border-slate-100 px-4 py-3 last:border-b-0 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.03]';
// Actions show on hover or focus where there is a mouse; always on touch screens
const ACTIONS =
    'flex shrink-0 items-center justify-end gap-0.5 transition-opacity max-sm:w-full max-sm:justify-start max-sm:pl-[4.75rem] sm:w-[6.5rem] pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100';
const ICON_BTN =
    'grid size-8 place-items-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white';
const DANGER = 'hover:bg-rose-50! hover:text-rose-600! dark:hover:bg-rose-500/10!';
/** Right-hand column: when (and for links, views); hidden on phones, where it joins the meta line. */
const WHEN =
    'hidden w-32 shrink-0 text-right text-xs whitespace-nowrap text-slate-500 tabular-nums sm:block dark:text-slate-400';

/** The task's icon on a soft tile (grows a little when the row is hovered). */
const TaskTile = ({ task, muted }: { task: TaskId; muted?: boolean }) => (
    <span
        className={cn(
            'lib-tile grid size-9 shrink-0 place-items-center rounded-lg',
            muted
                ? 'bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500'
                : 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400',
        )}
    >
        <HugeiconsIcon icon={TASKS[task].icon} size={16} />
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
}

/** Saved or Recent: the whole row opens it; Copy · (Save) · Delete on hover. */
export function ItemRow({ item, kind, onOpen, onKeep, onDelete, picked, onPick }: ItemRowProps) {
    const tname = toolLabel(item.task);
    const when = ago(item.createdAt);
    return (
        <li data-row={item.id} className={cn(ROW, pickedRow(picked))}>
            <PickBox
                picked={picked}
                onPick={onPick}
                name={kind === 'saved' ? (item as SavedItem).title : `${tname}, ${when}`}
            />
            <button
                type="button"
                onClick={onOpen}
                title={`Open in ${tname}`}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left max-sm:basis-[calc(100%-1.75rem)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500"
            >
                <TaskTile task={item.task} />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
                        {kind === 'saved' ? (item as SavedItem).title : tname}
                    </span>
                    <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        {kind === 'saved' && <span className="shrink-0">{tname} ·</span>}
                        <span className="shrink-0 whitespace-nowrap sm:hidden">{when} ·</span>
                        <span className="truncate font-mono">{preview(item.content)}</span>
                    </span>
                </span>
            </button>
            <span className={WHEN}>{when}</span>
            <div className={ACTIONS}>
                <CopyButton text={item.content} label="Copy content" what="Content copied" />
                {onKeep && (
                    <IconButton icon={Bookmark01Icon} label="Save to Library" onClick={onKeep} />
                )}
                <IconButton icon={Delete02Icon} label="Delete" onClick={onDelete} danger />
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
        <li data-row={link.code} className={cn(ROW, pickedRow(picked))}>
            <PickBox picked={picked} onPick={onPick} name={link.title || `link ${link.code}`} />
            <TaskTile task={link.task} muted={!live} />
            <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-4.75rem)]">
                <p className="flex min-w-0 items-center gap-1.5">
                    <span
                        className={cn(
                            'truncate text-sm font-medium',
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
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    <code className="font-mono">
                        {host}/{link.code}
                    </code>{' '}
                    · {toolLabel(link.task)}
                    <span className="sm:hidden"> · {status}</span>
                </p>
            </div>
            <span className={WHEN}>
                <span
                    className={cn(
                        'inline-flex items-center gap-1.5',
                        live ? 'text-slate-700 dark:text-slate-200' : '',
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
            </span>
            <div className={ACTIONS}>
                {live ? (
                    <>
                        <IconButton
                            icon={LinkSquare01Icon}
                            label="Open in a new tab"
                            onClick={() => window.open(url, '_blank', 'noopener')}
                        />
                        <CopyButton text={url} label="Copy link" what="Link copied" />
                        <IconButton icon={Unlink02Icon} label="Revoke" onClick={onRevoke} danger />
                    </>
                ) : (
                    <IconButton
                        icon={Delete02Icon}
                        label="Remove from the list"
                        onClick={onRemove}
                    />
                )}
            </div>
        </li>
    );
}
