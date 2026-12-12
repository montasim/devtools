import {
    ArrowRight01Icon,
    Bookmark01Icon,
    Copy01Icon,
    Delete02Icon,
    Edit02Icon,
    FileSearchIcon,
    Share08Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCopy } from '@/hooks/use-copy';

import { ago, toolLabel } from '../format';
import type { RecentItem, SavedItem } from '../model';

interface PreviewProps {
    item?: SavedItem | RecentItem;
    kind: 'saved' | 'recent';
    onOpen: () => void;
    onDelete: () => void;
    onKeep?: () => void;
    onRename?: (title: string) => void;
    onShare?: () => void;
}

/** The selected item on the right: what it is, then Open in the tool, Copy, Rename and Delete. */
export function LibraryPreview({
    item,
    kind,
    onOpen,
    onDelete,
    onKeep,
    onRename,
    onShare,
}: PreviewProps) {
    const { copy } = useCopy();
    const [renaming, setRenaming] = useState(false);
    if (!item)
        return (
            <div className="grid h-full place-items-center p-6 text-center text-sm text-subtle">
                <span className="grid justify-items-center gap-2">
                    <HugeiconsIcon icon={FileSearchIcon} size={22} />
                    Select an item to see it here. Double-click opens it.
                </span>
            </div>
        );
    const tool = toolLabel(item.task);
    const title = kind === 'saved' ? (item as SavedItem).title : tool;
    return (
        <div className="sec-swap flex h-full min-h-0 flex-col" key={item.id}>
            <div className="grid gap-1 border-b border-line p-4">
                {renaming && onRename ? (
                    <Input
                        autoFocus
                        aria-label="Name"
                        defaultValue={title}
                        className="h-8"
                        onBlur={(event) => {
                            const next = event.currentTarget.value.trim();
                            if (next && next !== title) onRename(next);
                            setRenaming(false);
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') event.currentTarget.blur();
                            if (event.key === 'Escape') setRenaming(false);
                        }}
                    />
                ) : (
                    <h2 className="truncate text-[15px] font-semibold text-ink">{title}</h2>
                )}
                <p className="text-xs text-subtle">
                    {tool} · {ago(item.createdAt)}
                </p>
            </div>
            <pre className="min-h-0 flex-1 overflow-auto bg-surface-2 p-4 font-mono text-xs leading-5 whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">
                {item.content || 'Settings only: nothing was typed in.'}
                {item.contentB && `\n\n— Second input —\n\n${item.contentB}`}
            </pre>
            <div className="grid gap-2 border-t border-line p-3">
                <Button variant="primary" size="sm" onClick={onOpen} className="btn-accent">
                    Open in {tool}
                    <HugeiconsIcon icon={ArrowRight01Icon} />
                </Button>
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => copy(item.content, 'Content copied')}>
                        <HugeiconsIcon icon={Copy01Icon} />
                        Copy
                    </Button>
                    {onShare && (
                        <Button size="sm" onClick={onShare}>
                            <HugeiconsIcon icon={Share08Icon} />
                            Share
                        </Button>
                    )}
                    {onKeep && (
                        <Button size="sm" onClick={onKeep}>
                            <HugeiconsIcon icon={Bookmark01Icon} />
                            Save
                        </Button>
                    )}
                    {onRename && (
                        <Button size="sm" onClick={() => setRenaming(true)}>
                            <HugeiconsIcon icon={Edit02Icon} />
                            Rename
                        </Button>
                    )}
                    <Button size="sm" variant="danger-ghost" onClick={onDelete} className="ml-auto">
                        <HugeiconsIcon icon={Delete02Icon} />
                        Delete
                    </Button>
                </div>
            </div>
        </div>
    );
}
