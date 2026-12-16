import { Search01Icon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { Fragment, useState } from 'react';

import { Button } from '@/components/ui/button';
import { KeepEmpty } from '@/components/ui/keep';
import { OverlayDialog, OverlayInput, ShortcutGroup, ShortcutRow } from '@/components/ui/overlays';
import { SHORTCUT_GROUPS } from '@/hooks/use-app-shortcut';
import { useShortcutBindings } from '@/hooks/use-shortcut-bindings';

export function ShortcutSheet({
    open,
    phone,
    onClose,
}: {
    open: boolean;
    phone?: boolean;
    onClose: () => void;
}) {
    const navigate = useNavigate();
    const overrides = useShortcutBindings();
    const [query, setQuery] = useState('');
    const text = query.trim().toLowerCase();
    const groups = SHORTCUT_GROUPS.map(({ group, rows }) => ({
        group,
        rows: rows
            .map((row) => {
                const own = overrides[row.label];
                const keys = (own ?? row.keys).map((binding) => binding.join(' '));
                return {
                    label: row.label,
                    keys: keys.join(own ? ' · ' : (row.separator ?? ' · ')),
                };
            })
            .filter(
                (row) =>
                    !text ||
                    group.toLowerCase().includes(text) ||
                    row.label.toLowerCase().includes(text),
            ),
    })).filter((group) => group.rows.length);
    return (
        <OverlayDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    setQuery('');
                    onClose();
                }
            }}
            placement={phone ? 'sheet' : 'center'}
            width={560}
            title="Keyboard shortcuts"
            action={
                <Button
                    variant="link"
                    size="sm"
                    onClick={() => {
                        onClose();
                        void navigate({ to: '/settings', search: { section: 'keys' } });
                    }}
                >
                    Change in Settings
                </Button>
            }
        >
            <OverlayInput
                label="Search shortcuts"
                placeholder="Search shortcuts"
                kind="search"
                icon={Search01Icon}
                value={query}
                onChange={setQuery}
            />
            {groups.length ? (
                groups.map(({ group, rows }) => (
                    <Fragment key={group}>
                        <ShortcutGroup label={group} />
                        {rows.map((row) => (
                            <ShortcutRow key={row.label} label={row.label} keys={row.keys} />
                        ))}
                    </Fragment>
                ))
            ) : (
                <KeepEmpty
                    icon={Search01Icon}
                    title={`No shortcuts match “${query.trim()}”`}
                    action={<Button onClick={() => setQuery('')}>Clear the search</Button>}
                >
                    Try a command name, like copy or theme.
                </KeepEmpty>
            )}
        </OverlayDialog>
    );
}
