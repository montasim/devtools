import { Download01Icon } from '@hugeicons/core-free-icons';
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
import { cleanFileName, fileBase, fileExt } from '@/lib/download';

interface FileNameDialogProps {
    /** The suggested file (e.g. "formatted.json"); null = closed. */
    request: { file: string; label: string } | null;
    onCancel: () => void;
    onConfirm: (file: string) => void;
}

/** Name the file before it downloads. The extension is fixed (it decides the format). */
export function FileNameDialog({ request, onCancel, onConfirm }: FileNameDialogProps) {
    const [name, setName] = useState('');
    // Each new download starts with its suggested name
    const [seen, setSeen] = useState(request);
    if (request !== seen) {
        setSeen(request);
        if (request) setName(fileBase(request.file));
    }

    const ext = request ? fileExt(request.file) : '';
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!request) return;
        onConfirm(`${cleanFileName(name) || fileBase(request.file)}.${ext}`);
    };

    return (
        <Dialog open={!!request} onOpenChange={(o) => !o && onCancel()}>
            <DialogContent className="w-[min(92vw,484px)]">
                <form onSubmit={submit}>
                    <DialogHeader icon={<HugeiconsIcon icon={Download01Icon} size={20} />}>
                        <DialogTitle>Download</DialogTitle>
                        <DialogDescription>{request?.label}</DialogDescription>
                    </DialogHeader>
                    <div className="mt-5 text-sm">
                        <label htmlFor="dl-name-input" className="font-medium">
                            File name
                        </label>
                        <div className="mt-1.5 flex h-10 items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30 dark:border-white/10 dark:bg-zinc-800">
                            <input
                                id="dl-name-input"
                                autoFocus
                                onFocus={(e) => e.currentTarget.select()}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                maxLength={120}
                                spellCheck={false}
                                autoComplete="off"
                                className="min-w-0 flex-1 bg-transparent px-3 outline-none"
                            />
                            <span className="grid place-items-center border-l border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                                .{ext}
                            </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                            Letters, numbers, spaces, dashes and dots work everywhere.
                        </p>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="ghost">
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button type="submit" variant="primary">
                            <HugeiconsIcon
                                icon={Download01Icon}
                                size={14}
                                className="nudge nudge-down"
                            />
                            Download
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
