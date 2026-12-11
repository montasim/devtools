import { KeyboardIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/feedback';
import { Kbd } from '@/components/ui/kbd';
import { SectionLabel } from '@/components/ui/surface';
import { openShortcuts } from '@/stores/ui-store';

import { SHORTCUT_GROUPS, useSingleKeys } from './shortcuts';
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
            <HugeiconsIcon icon={KeyboardIcon} className="hint-scale" />
        </Button>
    );
}

/** A shortcut's keys as one key cap, the way the spec writes them (⌘ ⇧ C, Alt ↓ / ↑). */
function keyText(keys: string[], mod: string) {
    return keys.map((k) => (k === 'mod' ? mod : k === 'Shift' && mod === '⌘' ? '⇧' : k)).join(' ');
}

/** The spec's shortcut sheet: searchable, grouped by where the keys work. */
export function ShortcutsDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
}) {
    const mod = useModKey();
    const [singleKeys] = useSingleKeys();
    const [query, setQuery] = useState('');
    const q = query.trim().toLowerCase();
    const groups = SHORTCUT_GROUPS.map(
        ([group, list]) =>
            [
                group,
                list.filter(
                    (s) =>
                        (singleKeys || !s.single) &&
                        (!q ||
                            s.label.toLowerCase().includes(q) ||
                            keyText(s.keys, mod).toLowerCase().includes(q)),
                ),
            ] as const,
    ).filter(([, list]) => list.length);
    return (
        <Dialog
            open={open}
            onOpenChange={(o) => {
                if (!o) setQuery('');
                onOpenChange(o);
            }}
        >
            <DialogContent
                data-shortcuts=""
                aria-describedby={undefined}
                className="grid gap-3 sm:w-[min(92vw,560px)]"
            >
                <div className="flex items-center gap-2 pr-10">
                    <DialogTitle className="text-base font-semibold">
                        Keyboard shortcuts
                    </DialogTitle>
                    <Link
                        to="/settings"
                        onClick={() => onOpenChange(false)}
                        className="ml-auto text-xs text-brand-ink hover:underline"
                    >
                        Change in Settings
                    </Link>
                </div>
                <label className="flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-[9px] text-[12.5px] focus-within:border-brand [&>svg]:size-[17px] [&>svg]:text-subtle">
                    <HugeiconsIcon icon={Search01Icon} />
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search shortcuts"
                        aria-label="Search shortcuts"
                        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-subtle"
                    />
                </label>
                <div className="grid">
                    {groups.map(([group, list]) => (
                        <section key={group}>
                            <SectionLabel className="px-0 pt-2 pb-0.5">{group}</SectionLabel>
                            <dl>
                                {list.map((s) => (
                                    <div
                                        key={s.label}
                                        className="flex justify-between gap-2.5 py-1"
                                    >
                                        <dt>{s.label}</dt>
                                        <dd>
                                            <Kbd>{keyText(s.keys, mod)}</Kbd>
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    ))}
                    {!groups.length && (
                        <EmptyState icon={<HugeiconsIcon icon={Search01Icon} />} title="No matches">
                            No shortcut matches “{query.trim()}”. Try a word like copy or theme.
                        </EmptyState>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
