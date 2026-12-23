import { useEffect, useRef } from 'react';

import { SETTINGS, type Shortcut } from '@/components/app-pages/settings-data';
import { pressedKeys } from '@/hooks/use-shortcut-bindings';
import { useSettingsStore } from '@/stores/settings';
import { useShortcutsStore } from '@/stores/shortcuts';

const SINGLE_KEYS = 'Keyboard shortcuts: Single-key shortcuts';

export const SHORTCUT_GROUPS: { group: string; rows: Shortcut[] }[] = SETTINGS.keys.flatMap(
    (item) => (item.type === 'key-search' ? item.groups : []),
);

const DEFAULTS: Record<string, string[][]> = Object.fromEntries(
    SHORTCUT_GROUPS.flatMap((group) =>
        group.rows.map((row) => [
            row.label,
            row.keys.map((keys, index) =>
                index > 0 && row.separator?.trim() === '/'
                    ? [...(row.keys[0] ?? []).slice(0, -1), ...keys]
                    : keys,
            ),
        ]),
    ),
);

export function shortcutKeys(label: string) {
    return useShortcutsStore.getState().overrides[label] ?? DEFAULTS[label] ?? [];
}

const editable = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable || Boolean(target.closest('input,textarea,select')));

export type ShortcutOptions = { enabled?: boolean; nativeInFields?: boolean; first?: boolean };

export function useAppShortcut(
    label: string,
    run: (index: number) => void,
    { enabled = true, nativeInFields = false, first = false }: ShortcutOptions = {},
) {
    const bindings = useShortcutsStore((state) => state.overrides[label]) ?? DEFAULTS[label];
    const singleKeys = useSettingsStore((state) => state.changes[SINGLE_KEYS] !== false);
    const latest = useRef(run);
    useEffect(() => {
        latest.current = run;
    });
    useEffect(() => {
        if (!enabled || !bindings) return;
        const handle = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing || event.repeat) return;
            const pressed = pressedKeys(event).join('');
            if (!pressed) return;
            const index = bindings.findIndex((keys) => keys.join('') === pressed);
            if (index < 0) return;
            const modified = bindings[index]?.some((key) => key === '⌘' || key === 'Alt');
            if (!modified && (!singleKeys || editable(event.target))) return;
            if (nativeInFields && editable(event.target)) return;
            event.preventDefault();
            latest.current(index);
        };
        window.addEventListener('keydown', handle, first);
        return () => window.removeEventListener('keydown', handle, first);
    }, [bindings, enabled, nativeInFields, singleKeys, first]);
}

console.assert(
    DEFAULTS['Next / previous task']?.[1]?.join('') === 'Alt↑',
    'a second binding after a slash keeps the first one’s modifiers',
);
console.assert(Object.keys(DEFAULTS).length === 15, 'every listed shortcut has a binding');
