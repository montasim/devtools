import { Cancel01Icon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { EditorTab, EditorTabs } from '@/components/ui/ide';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

function TableTabs({
    names,
    open,
    most,
    onOpen,
    onAdd,
    onMove,
    onClose,
}: {
    names: string[];
    open: number;
    most: number;
    onOpen: (at: number) => void;
    onAdd: () => void;
    onMove: (to: number) => void;
    onClose: () => void;
}) {
    const act = (label: string, icon: typeof PlusSignIcon, onClick: () => void, off: boolean) => (
        <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t(label)}
            title={t(label)}
            disabled={off}
            onClick={onClick}
        >
            <HugeiconsIcon icon={icon} />
        </Button>
    );
    return (
        <div className="flex flex-none items-stretch border-b border-border bg-secondary">
            <div className="min-w-0 flex-1 [&>[role=tablist]]:border-b-0">
                <EditorTabs label="Tables">
                    {names.map((name, at) => (
                        <EditorTab key={at} active={at === open} onClick={() => onOpen(at)}>
                            {/^Table \d+$/.test(name) ? t(name) : name}
                        </EditorTab>
                    ))}
                </EditorTabs>
            </div>
            <div className="flex flex-none items-center gap-0.5 border-s border-border px-2">
                {act('Move table left', ArrowLeft01Icon, () => onMove(open - 1), open === 0)}
                {act(
                    'Move table right',
                    ArrowRight01Icon,
                    () => onMove(open + 1),
                    open >= names.length - 1,
                )}
                {act('Remove table', Cancel01Icon, onClose, names.length <= 2)}
                {act('Add table', PlusSignIcon, onAdd, names.length >= most)}
            </div>
        </div>
    );
}

export { TableTabs };
