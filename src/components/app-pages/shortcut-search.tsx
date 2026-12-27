import { ShortcutEditor } from '@/components/app-pages/shortcut-editor';
import {
    pressedKeys,
    resetShortcut,
    resetShortcuts,
    useShortcutBindings,
} from '@/hooks/use-shortcut-bindings';
import { PencilEdit02Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, type KeyboardEvent } from 'react';
import type { Shortcut } from '@/components/app-pages/settings-data';
import { Button } from '@/components/ui/button';
import { ConnBox, ConnField, ConnKeys } from '@/components/ui/conn';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { KeepSectionLabel } from '@/components/ui/keep';
import { NoMatch } from '@/components/ui/launcher';
import { PrefsCard, PrefsLayout, PrefsRow } from '@/components/ui/prefs';
import { foundIn, t } from '@/lib/language';

function normalize(keys: string) {
    return keys
        .toLowerCase()
        .replace(/command|control|ctrl|cmd|meta/g, '⌘')
        .replace(/shift/g, '⇧')
        .replace(/option|⌥/g, 'alt')
        .replace(/(?:arrow)?up/g, '↑')
        .replace(/(?:arrow)?down/g, '↓')
        .replace(/[+\s]/g, '');
}

function bindings(shortcut: Shortcut) {
    return shortcut.keys.map((keys) => normalize(keys.join('')));
}

export function ShortcutSearch({
    groups: defaults,
}: {
    groups: { group: string; rows: Shortcut[] }[];
}) {
    const overrides = useShortcutBindings();
    const groups = defaults.map((group) => ({
        ...group,
        rows: group.rows.map((row) => ({
            ...row,
            keys:
                overrides[row.label] ??
                row.keys.map((keys, index) =>
                    index > 0 && row.separator?.trim() === '/'
                        ? [...row.keys[0].slice(0, -1), ...keys]
                        : keys,
                ),
        })),
    }));
    const [editing, setEditing] = useState<Shortcut | null>(null);
    const [query, setQuery] = useState('');
    const text = query.trim().toLowerCase();
    const chord = normalize(text);
    const matches = groups
        .map(({ group, rows }) => ({
            group,
            rows: rows.filter(
                (row) =>
                    foundIn(text, [group, row.label]) ||
                    bindings(row).some(
                        (binding) =>
                            binding === chord ||
                            (['⌘', '⇧', 'alt', '↑', '↓'].includes(chord) &&
                                binding.includes(chord)),
                    ),
            ),
        }))
        .filter((group) => group.rows.length);
    function keyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setQuery('');
            return;
        }
        const key = event.key;
        if (['Control', 'Meta', 'Alt', 'Shift', 'Tab'].includes(key)) return;
        if (!(
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            key === 'ArrowUp' ||
            key === 'ArrowDown'
        ))
            return;
        const keys = pressedKeys(event);
        const pressed = normalize(keys.join(''));
        if (!groups.some((group) => group.rows.some((row) => bindings(row).includes(pressed))))
            return;
        event.preventDefault();
        event.stopPropagation();
        setQuery(keys.join(' '));
        event.currentTarget.select();
    }
    return (
        <PrefsLayout kind="stack">
            <ConnBox kind="line">
                <ConnField
                    icon={Search01Icon}
                    grow
                    input={{
                        value: query,
                        onChange: setQuery,
                        onKeyDown: keyDown,
                        type: 'search',
                        label: 'Search shortcuts',
                        placeholder: 'Search shortcuts or press keys',
                    }}
                />
                <ConfirmButton
                    confirmation={{ title: 'Reset all keyboard shortcuts?', action: 'Reset' }}
                    onClick={resetShortcuts}
                    size="sm"
                    disabled={Object.keys(overrides).length === 0}
                >
                    {t('Reset all')}
                </ConfirmButton>
            </ConnBox>
            {matches.map(({ group, rows }) => (
                <PrefsLayout key={group} kind="block">
                    <KeepSectionLabel inset="group">{group}</KeepSectionLabel>
                    <PrefsCard>
                        {rows.map((shortcut) => {
                            const open = editing?.label === shortcut.label;
                            return (
                                <PrefsRow
                                    key={shortcut.label}
                                    title={shortcut.label}
                                    modified={overrides[shortcut.label] !== undefined}
                                    onRestore={() => resetShortcut(shortcut.label)}
                                    wide={open}
                                >
                                    {open && editing ? (
                                        <ShortcutEditor
                                            shortcut={editing}
                                            rows={groups.flatMap((one) => one.rows)}
                                            modified={overrides[editing.label] !== undefined}
                                            close={() => setEditing(null)}
                                        />
                                    ) : (
                                        <>
                                            <ConnKeys
                                                groups={shortcut.keys}
                                                separator={shortcut.separator}
                                            />
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label={t('Change {{a}}', {
                                                    a: shortcut.label,
                                                })}
                                                onClick={() => setEditing(shortcut)}
                                            >
                                                <HugeiconsIcon icon={PencilEdit02Icon} />
                                            </Button>
                                        </>
                                    )}
                                </PrefsRow>
                            );
                        })}
                    </PrefsCard>
                </PrefsLayout>
            ))}
            {matches.length === 0 && (
                <NoMatch
                    icon={Search01Icon}
                    title={t('No shortcuts match “{{a}}”', { a: query.trim() })}
                    detail="Try a command name or a key combination."
                >
                    <Button onClick={() => setQuery('')}>{t('Clear the search')}</Button>
                </NoMatch>
            )}
        </PrefsLayout>
    );
}
