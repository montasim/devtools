import { AlertCircleIcon } from '@hugeicons/core-free-icons';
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

export interface ConfirmRequest {
    title: string;
    body: string;
    okLabel: string;
}

interface ConfirmDialogProps {
    /** What to ask; null closes the dialog. */
    request: ConfirmRequest | null;
    onCancel: () => void;
    onConfirm: () => void;
}

/** Confirm an action that can't be undone (Delete, Revoke link): soft-red button, Cancel first. */
export function ConfirmDialog({ request, onCancel, onConfirm }: ConfirmDialogProps) {
    // Keep the text while the dialog fades out after closing
    const [shown, setShown] = useState(request);
    if (request && request !== shown) setShown(request);
    return (
        <Dialog open={!!request} onOpenChange={(o) => !o && onCancel()}>
            <DialogContent showClose={false} className="w-[min(92vw,462px)]">
                <DialogHeader
                    icon={<HugeiconsIcon icon={AlertCircleIcon} size={20} />}
                    tone="danger"
                    className="pr-0"
                >
                    <DialogTitle>{shown?.title}</DialogTitle>
                    <DialogDescription className="mt-1 text-slate-500 dark:text-slate-400">
                        {shown?.body}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="ghost" className="h-9 px-3.5">
                            Cancel
                        </Button>
                    </DialogClose>
                    <Button
                        variant="destructive"
                        onClick={onConfirm}
                        className="h-9 px-3.5 shadow-xs"
                    >
                        {shown?.okLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
