import { Cancel01Icon, KeyboardIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { openShortcuts } from '@/stores/ui-store';

import { Keys } from './search-command';
import { useModKey } from './use-mod-key';

export function ShortcutsButton({
    className,
    onClick = openShortcuts,
}: {
    className?: string;
    onClick?: () => void;
}) {
    return (
        <Button
            variant="ghost"
            size="icon"
            onClick={onClick}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            className={className}
        >
            <HugeiconsIcon icon={KeyboardIcon} size={18} className="hint-scale" />
        </Button>
    );
}

/** Same rows and order as the prototype; `mod` becomes ⌘ on a Mac and Ctrl elsewhere. */
const SHORTCUTS: [string, string[]][] = [
    ['Search everything', ['mod', 'K']],
    ['Copy result', ['mod', 'Shift', 'C']],
    ['Save to library', ['mod', 'S']],
    ['Import a file or URL', ['mod', 'O']],
    ['Next / previous task', ['Alt', '↓', '/', '↑']],
    ['Show this list', ['?']],
];

export function ShortcutsDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
}) {
    const mod = useModKey();
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showClose={false}
                data-shortcuts=""
                aria-describedby={undefined}
                className="w-[min(92vw,484px)] p-0"
            >
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
                    <DialogTitle>Keyboard shortcuts</DialogTitle>
                    <DialogClose
                        className="grid size-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5"
                        aria-label="Close"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={16} />
                    </DialogClose>
                </div>
                <dl className="divide-y divide-slate-100 px-5 py-2 text-sm dark:divide-white/5">
                    {SHORTCUTS.map(([label, keys]) => (
                        <div key={label} className="flex items-center justify-between py-2.5">
                            <dt>{label}</dt>
                            <dd>
                                <Keys keys={keys.map((k) => (k === 'mod' ? mod : k))} />
                            </dd>
                        </div>
                    ))}
                </dl>
            </DialogContent>
        </Dialog>
    );
}
