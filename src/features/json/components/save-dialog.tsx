import { Bookmark01Icon } from '@hugeicons/core-free-icons';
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
import { SecretsNotice } from '@/features/share/components/share-dialog';
import { useNow } from '@/hooks/use-now';

import { TASKS, type TaskId } from '../tasks/registry';

/** Ctrl+S inside the open dialog submits this form (see workspace.tsx). */
export const SAVE_FORM_ID = 'save-form';

interface SaveDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    task: TaskId;
    onSave: (title: string) => void;
    /** What the title starts as (the page's own title field, say). */
    defaultTitle?: string;
    /** The input usually holds secrets: show "Include the values" (the caller masks what is sent). */
    secrets?: { include: boolean; onInclude: (include: boolean) => void };
}

/** Save to My library with an optional title (a sensible default is used when left empty). */
export function SaveDialog({
    open,
    onOpenChange,
    task,
    onSave,
    defaultTitle = '',
    secrets,
}: SaveDialogProps) {
    const [title, setTitle] = useState('');
    // Each time it opens, the title starts afresh
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) setTitle(defaultTitle);
    }
    const now = useNow();
    const fallback = `${TASKS[task].label} · ${new Date(now).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;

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
                        <DialogTitle>Save to Library</DialogTitle>
                        <DialogDescription>Pick up where you left off.</DialogDescription>
                    </DialogHeader>
                    <div className="mt-5 space-y-4 text-sm">
                        <label className="block">
                            <span className="font-medium">
                                Name <span className="font-normal text-slate-500">(optional)</span>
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
                    </div>
                    {secrets && <SecretsNotice {...secrets} />}
                    <DialogFooter>
                        <span className="mr-auto hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
                            Reopen it from Library any time
                        </span>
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
