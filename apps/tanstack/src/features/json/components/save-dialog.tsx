import { Bookmark01Icon, File02Icon, TextIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useNow } from '@/hooks/use-now';

import { formatBytes } from '../engine';
import { TASKS, type TaskId } from '../tasks/registry';

/** Ctrl+S inside the open dialog submits this form (see workspace.tsx). */
export const SAVE_FORM_ID = 'save-form';

interface SaveDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    task: TaskId;
    content: string;
    onSave: (title: string) => void;
}

/** Save to My library with an optional title (a sensible default is used when left empty). */
export function SaveDialog({ open, onOpenChange, task, content, onSave }: SaveDialogProps) {
    const [title, setTitle] = useState('');
    // Each time it opens, the title starts empty
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) setTitle('');
    }
    const now = useNow();
    const fallback = `${TASKS[task].label} · ${new Date(now).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;

    const cells = [
        { label: 'Task', value: TASKS[task].label, icon: TASKS[task].icon },
        { label: 'Lines', value: String(content.split('\n').length), icon: TextIcon },
        {
            label: 'Size',
            value: formatBytes(new TextEncoder().encode(content).length),
            icon: File02Icon,
        },
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[min(92vw,506px)]">
                <form
                    id={SAVE_FORM_ID}
                    onSubmit={(e) => {
                        e.preventDefault();
                        onSave(title.trim() || fallback);
                    }}
                >
                    <DialogHeader icon={<HugeiconsIcon icon={Bookmark01Icon} size={20} />}>
                        <DialogTitle>Save to My library</DialogTitle>
                        <DialogDescription>Pick up where you left off.</DialogDescription>
                    </DialogHeader>
                    <div className="mt-5 space-y-4 text-sm">
                        <label className="block">
                            <span className="font-medium">
                                Title <span className="font-normal text-slate-500">(optional)</span>
                            </span>
                            <Input
                                id="save-title-input"
                                className="mt-1.5"
                                maxLength={80}
                                autoComplete="off"
                                autoFocus
                                placeholder={fallback}
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                            />
                        </label>
                        {/* What will be saved */}
                        <dl className="grid grid-cols-3 gap-2 text-xs">
                            {cells.map((c) => (
                                <div
                                    key={c.label}
                                    className="rounded-lg border border-slate-200 p-2.5 dark:border-white/10"
                                >
                                    <dt className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                        <HugeiconsIcon icon={c.icon} size={12} />
                                        {c.label}
                                    </dt>
                                    <dd className="mt-0.5 truncate font-medium text-slate-900 dark:text-white">
                                        {c.value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="ghost">
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button type="submit" variant="primary">
                            <HugeiconsIcon
                                icon={Bookmark01Icon}
                                size={14}
                                className="nudge nudge-lift"
                            />
                            Save
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
